using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.OrderQueries;

namespace ShopGiay.Entity;
public sealed class DonHang
{
    public long DonHangID { get; init; }
    public required string MaDonHang { get; init; }
    public Guid MaYeuCauTao { get; init; }
    public long KhachHangID { get; init; }
    public required string HoTenNguoiNhan { get; init; }
    public required string SoDienThoaiNhan { get; init; }
    public string? EmailNhan { get; init; }
    public required string DiaChiNhan { get; init; }
    public string? PhuongXa { get; init; }
    public string? TinhThanh { get; init; }
    public string? GhiChu { get; init; }
    public int PhuongThucID { get; init; }
    public string? MaPhuongThuc { get; init; }
    public string TrangThai { get; private set; } = "CHO_XAC_NHAN";
    public string TrangThaiGiaoHang { get; private set; } = "CHUA_GIAO";
    public decimal TienHang { get; init; }
    public decimal TienGiam { get; init; }
    public decimal PhiVanChuyen { get; init; }
    public decimal TongThanhToan { get; init; }
    public required string TienTe { get; init; }
    public DateTime NgayDat { get; init; }
    public DateTime? HanThanhToan { get; init; }
    public DateTime? NgayGiao { get; private set; }
    public DateTime? NgayHoanThanh { get; private set; }
    public DateTime? NgayHuy { get; private set; }
    public string? LyDoHuy { get; private set; }
    public long? NguoiHuyID { get; private set; }

    // Khóa đơn trước khi áp dụng chuyển trạng thái.
    public static Task<DonHang?> KhoaDeCapNhat(SqlSession db,long id) => db.One<DonHang>(LockOrder,id);
    public static Task<DonHang?> KhoaDeThuTien(SqlSession db,long id) => db.One<DonHang>(LockOrderWithMethod,id);
    public static Task<DonHang?> KhoaDoiSoatTre(SqlSession db,long id) => db.One<DonHang>(LockLateOrder,id);

    // Tạo đơn hàng với thời hạn thanh toán tính theo đồng hồ MySQL.
    public Task<long> Them(SqlSession db,int? waitMinutes) => db.Insert("""
        INSERT INTO DonHang(MaDonHang,MaYeuCauTao,KhachHangID,HoTenNguoiNhan,SoDienThoaiNhan,DiaChiNhan,GhiChu,
            PhuongThucID,TienHang,TienGiam,PhiVanChuyen,HanThanhToan)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? MINUTE))
        """,MaDonHang,MaYeuCauTao,KhachHangID,HoTenNguoiNhan,SoDienThoaiNhan,DiaChiNhan,GhiChu,
        PhuongThucID,TienHang,TienGiam,PhiVanChuyen,waitMinutes);

    public Task LuuHuyDon(SqlSession db) => db.Execute(CancelOrder,TrangThai,NgayHuy,NguoiHuyID,LyDoHuy,DonHangID);
    public Task LuuTienDo(SqlSession db) => db.Execute("UPDATE DonHang SET TrangThai=?,NgayGiao=?,NgayHoanThanh=?,PhienBan=PhienBan+1 WHERE DonHangID=?",
        TrangThai,NgayGiao,NgayHoanThanh,DonHangID);
    public Task LuuVanChuyen(SqlSession db,string? carrier,string? tracking) => db.Execute(UpdateDelivery,TrangThaiGiaoHang,carrier,tracking,DonHangID);
    public Task LuuHoanGiao(SqlSession db) => db.Execute("UPDATE DonHang SET TrangThai=?,TrangThaiGiaoHang=?,NgayHuy=?,NguoiHuyID=?,LyDoHuy=?,PhienBan=PhienBan+1 WHERE DonHangID=?",
        TrangThai,TrangThaiGiaoHang,NgayHuy,NguoiHuyID,LyDoHuy,DonHangID);
    public Task XoaHanThanhToan(SqlSession db) => db.Execute("UPDATE DonHang SET HanThanhToan=NULL WHERE DonHangID=?",DonHangID);
    public Task DanhDauDangGiao(SqlSession db) => db.Execute("UPDATE DonHang SET TrangThaiGiaoHang='DANG_GIAO' WHERE DonHangID=?",DonHangID);
    public Task DanhDauDaGiao(SqlSession db) => db.Execute("UPDATE DonHang SET TrangThaiGiaoHang='DA_GIAO' WHERE DonHangID=?",DonHangID);
    // Kiểm tra đơn còn ở trạng thái cho phép hủy trước khi giao.
    public bool ChoPhepHuy() => TrangThai is "CHO_XAC_NHAN" or "DA_XAC_NHAN" or "DANG_CHUAN_BI";

    // Kiểm tra trạng thái, ghi người hủy, lý do và thời điểm. Đơn đã hủy trả false.
    public bool HuyDon(long? nguoiHuyId,string lyDo,DateTime thoiDiem)
    {
        if (TrangThai == "DA_HUY") return false;
        if (!ChoPhepHuy()) throw new DomainRuleException("Đơn đang giao hoặc đã hoàn tất, không thể hủy.");
        GhiHuy(nguoiHuyId,lyDo,thoiDiem);
        return true;
    }
    // Xác định bước tiếp theo của đơn theo thứ tự xử lý.
    public static string? TrangThaiTiepTheo(string status) => status switch {
        "CHO_XAC_NHAN" => "DA_XAC_NHAN",
        "DA_XAC_NHAN" => "DANG_CHUAN_BI",
        "DANG_CHUAN_BI" => "DANG_GIAO",
        "DANG_GIAO" => "DA_GIAO",
        "DA_GIAO" => "HOAN_THANH",
        _ => null
    };

    // Kiểm tra đúng bước chuyển rồi ghi thời điểm giao hoặc hoàn thành tương ứng.
    public void CapNhatTrangThai(string next,DateTime thoiDiem)
    {
        if (TrangThaiTiepTheo(TrangThai) != next)
            throw new DomainRuleException("Trạng thái chuyển tiếp không hợp lệ.");
        TrangThai = next;
        if (next == "DA_GIAO") NgayGiao = thoiDiem;
        if (next == "HOAN_THANH") NgayHoanThanh = thoiDiem;
    }

    // Tính tổng báo giá từ tiền hàng, tiền giảm và phí giao trước khi lưu đơn.
    public decimal TinhTongThanhToan() => TienHang - TienGiam + PhiVanChuyen;

    // Chỉ cho đổi trạng thái giao hàng theo nhánh giao thất bại, giao lại hoặc chờ hoàn về.
    public void CapNhatVanChuyen(string action) => TrangThaiGiaoHang = action switch {
        "failed" when TrangThaiGiaoHang is "DANG_GIAO" or "CHUA_GIAO" => "GIAO_THAT_BAI",
        "retry" when TrangThaiGiaoHang == "GIAO_THAT_BAI" => "DANG_GIAO",
        "await-return" when TrangThaiGiaoHang == "GIAO_THAT_BAI" => "CHO_HOAN_VE",
        "tracking" => TrangThaiGiaoHang,
        _ => throw new DomainRuleException("Thao tác vận chuyển không phù hợp trạng thái.")
    };

    // Đánh dấu đã nhận kiện giao thất bại và hủy đơn sau khi kiện đã chờ hoàn về.
    public void NhanHoanGiao(long actor,string lyDo,DateTime thoiDiem)
    {
        if (TrangThai != "DANG_GIAO" || TrangThaiGiaoHang != "CHO_HOAN_VE")
            throw new DomainRuleException("Đơn phải được đánh dấu chờ hoàn về trước khi nhận.");
        TrangThaiGiaoHang = "DA_NHAN_HOAN";
        GhiHuy(actor,lyDo,thoiDiem);
    }

    // Ghi trạng thái hủy và thông tin truy vết chung cho hủy trước giao và hoàn giao.
    private void GhiHuy(long? actor,string lyDo,DateTime thoiDiem) =>
        (TrangThai,NgayHuy,LyDoHuy,NguoiHuyID) = ("DA_HUY",thoiDiem,lyDo,actor);
}
