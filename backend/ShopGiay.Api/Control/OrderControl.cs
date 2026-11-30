using System.Text.Json;
using ShopGiay.Entity;
using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.ApiInput;
using Q = ShopGiay.Infrastructure.OrderQueries;

namespace ShopGiay.Control;

public sealed class OrderControl(Sql sql,StoreSettings settings)
{
    public Task<List<dynamic>> List(long? customer,CancellationToken token) =>
        sql.Run(db => customer is null ? db.Rows(Q.All) : db.Rows(Q.ForCustomer,customer),token);

    public Task<object> Details(long id,SessionUser user,bool manager,CancellationToken token) =>
        sql.Run<object>(async db => {
            if (await db.One(Q.FindById,id) is not IDictionary<string,object?> row)
                throw new ApiException("Không tìm thấy đơn.",404);
            if (!manager && Convert.ToInt64(row["customerId"]) != user.Id)
                throw new ApiException("Không có quyền xem đơn.",403);
            var result = new Dictionary<string,object?>(row) {
                ["items"] = await db.Rows(Q.Items,id), ["history"] = await db.Rows(Q.History,id),
                ["refunds"] = await db.Rows(Q.Refunds,id), ["payments"] = await db.Rows(Q.Payments,id),
                ["settings"] = settings.Public
            };
            return result;
        },token);

    // Lấy đơn có khóa ghi trong giao dịch hiện tại hoặc báo không tìm thấy.
    private async Task<DonHang> LockOrder(SqlSession db,long id) =>
        await DonHang.KhoaDeCapNhat(db,id) ?? throw new ApiException("Không tìm thấy đơn.",404);

    // Hủy trên Entity, giải phóng tồn, lưu đơn và ghi lịch sử, khoản hoàn trong cùng giao dịch.
    // Đơn đã hủy trả về ngay để tránh ghi lặp.
    private async Task CancelLocked(SqlSession db,DonHang order,long? actor,string reason)
    {
        var id = order.DonHangID;
        var status = order.TrangThai;
        if (!order.HuyDon(actor,reason,DateTime.UtcNow)) return;
        foreach (var phanBo in await PhanBoTonKho.KhoaDangGiu(db,id)) {
            var released = phanBo.GiaiPhong(DateTime.UtcNow);
            await StockLedger.Change(db,actor,phanBo.BienTheID,"GIAI_PHONG",0,-released,phanBo.ChiTietDonHangID,null,reason);
            await phanBo.Luu(db);
        }
        await order.LuuHuyDon(db);
        await new LichSuDonHang { DonHangID=id,TrangThaiCu=status,TrangThaiMoi=order.TrangThai,NguoiThucHienID=actor,GhiChu=reason }.Them(db);
        await ThanhToan.HuyDangCho(db,id);
        await StockLedger.ReserveRefunds(db,id,reason);
        await db.Audit(actor,"HUY_DON","DonHang",id,reason);
    }

    // Khóa đơn, kiểm tra đơn thuộc khách đang đăng nhập rồi thực hiện hủy.
    public Task<object> Cancel(long id,long actor,JsonElement body,CancellationToken token) =>
        sql.Transaction(async db => {
            var order = await LockOrder(db,id);
            if (order.KhachHangID != actor) throw new ApiException("Không tìm thấy đơn.",404);
            await CancelLocked(db,order,actor,body.Text("reason").NullIfEmpty() ?? "Khách hủy đơn");
            return Ok;
        },token);

    // Duyệt đơn quá hạn, khóa và kiểm tra lại hạn thu trước khi hủy và đánh dấu giao dịch hết hạn.
    public async Task<int> Expire(CancellationToken token)
    {
        var ids = await sql.Run(db => db.Rows(Q.ExpiredOrders),token);
        var count = 0;
        foreach (var item in ids) {
            var id = (long)item.id;
            count += await sql.Transaction(async db => {
                var order = await DonHang.KhoaDeCapNhat(db,id);
                if (order is null || !order.ChoPhepHuy() ||
                    order.HanThanhToan is not DateTime deadline || deadline > DateTime.UtcNow ||
                    await db.Value<decimal>(Q.ConfirmedTotal,id) > 0) return 0;
                await CancelLocked(db,order,null,"Hệ thống: hết thời hạn chờ thanh toán");
                await ThanhToan.HetHanSauHuy(db,id);
                return 1;
            },token);
        }
        return count;
    }

    // Kiểm tra bước chuyển và tiền đã thu, xử lý xuất kho nếu cần rồi lưu lịch sử. Yêu cầu hủy dùng luồng chung.
    public Task<object> Advance(long id,long actor,JsonElement body,CancellationToken token) =>
        sql.Transaction(async db => {
            var order = await LockOrder(db,id);
            var next = body.Text("status");
            if (next == "DA_HUY") {
                await CancelLocked(db,order,actor,body.Required("reason","lý do hủy"));
                return Ok;
            }
            var current = order.TrangThai;
            order.CapNhatTrangThai(next,DateTime.UtcNow);
            var method = await db.Value<string>(Q.PaymentMethod,order.PhuongThucID);
            var paid = await db.Value<decimal>(Q.ConfirmedTotal,id);
            if (method != "COD" && paid < order.TongThanhToan)
                throw new ApiException("Cần đối soát thu đủ tiền chuyển khoản trước khi xác nhận/xử lý đơn.");
            if (next == "DA_GIAO") {
                if (order.TrangThaiGiaoHang is "GIAO_THAT_BAI" or "CHO_HOAN_VE")
                    throw new ApiException("Cần xử lý giao thất bại trước khi xác nhận đã giao.");
                await order.DanhDauDaGiao(db);
            }
            if (next == "DANG_GIAO") {
                await order.DanhDauDangGiao(db);
                foreach (var phanBo in await PhanBoTonKho.KhoaDangGiu(db,id)) {
                    var qty = -phanBo.XuatHang(DateTime.UtcNow);
                    await StockLedger.Change(db,actor,phanBo.BienTheID,"BAN_HANG",qty,qty,phanBo.ChiTietDonHangID,null,"Xuất giao đơn");
                    await phanBo.Luu(db);
                }
            }
            if (next == "HOAN_THANH" && paid < order.TongThanhToan)
                throw new ApiException("Cần xác nhận thu đủ tiền trước khi hoàn thành đơn.");
            await order.LuuTienDo(db);
            await new LichSuDonHang { DonHangID=id,TrangThaiCu=current,TrangThaiMoi=next,NguoiThucHienID=actor,GhiChu=body.Text("reason") }.Them(db);
            await db.Audit(actor,"CHUYEN_TRANG_THAI","DonHang",id,next);
            return Ok;
        },token);

    // Khóa đơn và khoản thu, kiểm tra hạn, phương thức và số dư, rồi xác nhận có bằng chứng.
    public Task<object> ConfirmPayment(long payment,long actor,JsonElement body,CancellationToken token) =>
        sql.Transaction(async db => {
            var id = await db.Value<long?>(Q.OrderForPayment,payment) ?? throw new ApiException("Không có giao dịch.");
            var order = await DonHang.KhoaDeThuTien(db,id) ?? throw new ApiException("Không tìm thấy đơn.",404);
            var row = await ThanhToan.Khoa(db,payment) ?? throw new ApiException("Không có giao dịch.");
            if (row.TrangThai == "DA_XAC_NHAN") return Ok;
            if (order.TrangThai == "DA_HUY" || row.TrangThai != "CHO_XAC_NHAN" ||
                (order.MaPhuongThuc == "COD" && order.TrangThai is not ("DA_GIAO" or "HOAN_THANH")))
                throw new ApiException("Chỉ xác nhận COD sau khi giao thành công. Đơn hủy cần đối soát tiền đến muộn.");
            if (order.HanThanhToan is DateTime deadline && deadline <= DateTime.UtcNow)
                throw new ApiException("Đã hết hạn thanh toán.");
            if (await db.Value<decimal>(Q.ConfirmedTotal,id) + row.SoTien > order.TongThanhToan)
                throw new ApiException("Khoản thu vượt giá trị đơn.");
            var proof = body.Required("proof","bằng chứng thu tiền");
            row.XacNhanThanhToan(actor,proof,DateTime.UtcNow);
            await row.LuuXacNhan(db);
            await order.XoaHanThanhToan(db);
            await db.Audit(actor,"XAC_NHAN_THU","ThanhToan",payment,proof);
            return Ok;
        },token);

    // Khóa đơn đang giao, áp dụng nhánh vận chuyển trên Entity rồi lưu thông tin theo dõi và lịch sử.
    public Task<object> Delivery(long id,long actor,JsonElement body,CancellationToken token) =>
        sql.Transaction(async db => {
            var order = await LockOrder(db,id);
            if (order.TrangThai != "DANG_GIAO") throw new ApiException("Chỉ xử lý vận chuyển cho đơn đang giao.");
            var reason = body.Required("reason","ghi chú vận chuyển");
            order.CapNhatVanChuyen(body.Text("action"));
            await order.LuuVanChuyen(db,body.Text("carrier",150).NullIfEmpty(),body.Text("tracking",100).NullIfEmpty());
            await new LichSuDonHang { DonHangID=id,TrangThaiCu="DANG_GIAO",TrangThaiMoi="DANG_GIAO",NguoiThucHienID=actor,GhiChu=$"Vận chuyển {order.TrangThaiGiaoHang}: {reason}" }.Them(db);
            await db.Audit(actor,"VAN_CHUYEN","DonHang",id,reason);
            return Ok;
        },token);

    // Kiểm đủ hàng hoàn về, nhập phần bán lại, lưu trạng thái đơn và lập khoản hoàn nếu đã thu.
    public Task<object> Receive(long id,long actor,JsonElement body,CancellationToken token) =>
        sql.Transaction(async db => {
            var order = await LockOrder(db,id);
            if (order.TrangThaiGiaoHang == "DA_NHAN_HOAN") return Ok;
            if (order.TrangThai != "DANG_GIAO" || order.TrangThaiGiaoHang != "CHO_HOAN_VE")
                throw new ApiException("Đơn phải được đánh dấu chờ hoàn về trước khi nhận.");
            var reason = body.Required("reason","kết quả kiểm hàng");
            order.NhanHoanGiao(actor,reason,DateTime.UtcNow);
            var lines = await ChiTietDonHang.KhoaTheoDon(db,id);
            var items = body.Items();
            if (items.Length != lines.Count) throw new ApiException("Cần kiểm đếm đầy đủ các dòng hàng hoàn về.");
            var stock = new Dictionary<long,int>();
            foreach (var line in lines) {
                var detail = (long)line.ChiTietDonHangID;
                var qty = (int)line.SoLuong;
                var matches = items.Where(x => Integer(x.Field("itemId"),1,long.MaxValue) == detail).ToArray();
                if (matches.Length != 1 || Integer(matches[0].Field("received"),0,qty) != qty)
                    throw new ApiException("Chỉ xác nhận khi đã kiểm đủ toàn bộ kiện hàng.");
                stock.Add(detail,(int)Integer(matches[0].Field("sellable"),0,qty));
            }
            var receipt = await PhieuKho.TaoPhieuHoanGiao(db,reason,actor,id);
            foreach (var line in lines) {
                var qty = stock[(long)line.ChiTietDonHangID];
                if (qty == 0) continue;
                var variant = (long)line.BienTheID;
                var receiptLine = await ChiTietPhieuKho.ThemHangHoan(db,receipt,variant,qty,$"Đã nhận {line.SoLuong}, bán lại {qty}. {reason}");
                await StockLedger.Change(db,actor,variant,"NHAN_TRA",qty,0,null,receiptLine,reason);
            }
            await order.LuuHoanGiao(db);
            await ThanhToan.HuyDangCho(db,id);
            await StockLedger.ReserveRefunds(db,id,"Hoàn tiền đơn giao thất bại " + (string)order.MaDonHang);
            await new LichSuDonHang { DonHangID=id,TrangThaiCu="DANG_GIAO",TrangThaiMoi="DA_HUY",NguoiThucHienID=actor,GhiChu="Đã nhận hàng giao thất bại. " + reason }.Them(db);
            await db.Audit(actor,"NHAN_HOAN_GIAO","DonHang",id,body.GetRawText());
            return Ok;
        },token);

    // Xác nhận tiền chuyển khoản đến sau khi hủy và lập khoản hoàn theo số thực thu.
    public Task<object> LatePayment(long id,long actor,JsonElement body,CancellationToken token) =>
        sql.Transaction(async db => {
            var order = await DonHang.KhoaDoiSoatTre(db,id);
            if (order is null) throw new ApiException("Không tìm thấy đơn.",404);
            if (order.TrangThai != "DA_HUY" || order.MaPhuongThuc != "BANK_TRANSFER")
                throw new ApiException("Chỉ đối soát chuyển khoản đến sau khi đơn bị hủy.");
            var pay = await ThanhToan.KhoaCuoiCuaDon(db,id) ?? throw new ApiException("Không có giao dịch.");
            if (pay.TrangThai == "DA_XAC_NHAN") return Ok;
            var amount = Integer(body.Field("amount"),1,(long)order.TongThanhToan,"Số tiền nhận phải dương và không vượt tổng đơn.");
            pay.XacNhanThanhToan(actor,body.Required("proof","bằng chứng tiền vào"),DateTime.UtcNow,amount);
            await pay.LuuXacNhan(db);
            await StockLedger.ReserveRefunds(db,id,"Chuyển khoản đến sau khi đơn đã hủy");
            await db.Audit(actor,"THU_TIEN_DEN_MUON","DonHang",id,"Đối soát và tạo khoản hoàn");
            return Ok;
        },token);
}
