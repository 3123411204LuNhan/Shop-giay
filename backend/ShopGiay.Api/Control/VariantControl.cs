using System.Globalization;
using System.Text.RegularExpressions;
using MySqlConnector;
using System.Text.Json;
using ShopGiay.Entity;
using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.ApiInput;
using Q = ShopGiay.Infrastructure.VariantQueries;

namespace ShopGiay.Control;

public sealed class VariantControl(Sql sql)
{
    // Đọc danh sách biến thể, tùy chọn lọc theo sản phẩm đã chọn.
    public Task<List<dynamic>> Variants(string? productId,CancellationToken token) =>
        sql.Run(db => BienTheSanPham.DocDanhSach(db,productId is null ? null : Id(productId)),token);

    // Chuẩn hóa size EU và lưu để dùng trong form biến thể.
    public Task<object> Size(JsonElement body,CancellationToken token)
    {
        var raw = body.Text("name").Replace(',','.');
        if (!Regex.IsMatch(raw,@"\A[0-9]{1,3}(\.[0-9]{1,2})?\z") || Number(raw) <= 0)
            throw new ApiException("Size EU phải là số dương, ví dụ 42 hoặc 42.5.");
        var number = Number(raw);
        var value = number.ToString("0.##",CultureInfo.InvariantCulture);
        return sql.Transaction<object>(async db => {
            await KichCo.ThemNeuChuaCo(db,value,decimal.Floor(number));
            return (object)(await KichCo.TimTheoGiaTri(db,value))!;
        },token);
    }

    // Kiểm tra tên, mã màu rồi lưu để dùng trong form biến thể.
    public Task<object> Color(JsonElement body,CancellationToken token)
    {
        var name = Regex.Replace(body.Text("name"),@"\s+"," ");
        var hex = body.Text("hex");
        if (name.Length is < 1 or > 100) throw new ApiException("Tên màu phải từ 1 đến 100 ký tự.");
        if (hex.Length > 0 && !Regex.IsMatch(hex,@"\A#[a-fA-F0-9]{6}\z")) throw new ApiException("Mã màu cần có dạng #RRGGBB.");
        return sql.Transaction<object>(async db => {
            await MauSac.ThemNeuChuaCo(db,name,hex.NullIfEmpty());
            return (object)(await MauSac.TimTheoTen(db,name))!;
        },token);
    }

    // Dịch lỗi trùng SKU hoặc trùng tổ hợp size và màu.
    private static async Task<object> VariantWrite(Func<Task<object>> write)
    {
        try { return await write(); }
        catch (MySqlException e) when (e.Number == 1062) {
            throw new ApiException(e.Message.Contains("SKU") ? "SKU đã tồn tại." : "Sản phẩm đã có biến thể với size và màu này.",409);
        }
    }

    // Giá bỏ trống hoặc bằng 0 dùng giá của sản phẩm.
    private static decimal? VariantPrice(JsonElement body) => body.Text("price") is "" or "0" ? null : SanPham.ChuanHoaGia(Number(body.Field("price")));

    // Dựng biến thể, lưu tổ hợp size và màu, sau đó tạo dòng tồn và nhật ký.
    public Task<object> CreateVariant(long actor,JsonElement body,CancellationToken token) => VariantWrite(() =>
        sql.Transaction<object>(async db => {
            var sku = body.Required("sku","SKU",80);
            var variant = new BienTheSanPham { SanPhamID = Id(body.Field("productId")), SKU = sku };
            variant.CapNhatThongTin((int)Id(body.Field("sizeId")),(int)Id(body.Field("colorId")),VariantPrice(body),false);
            var id = await variant.Them(db);
            await BienTheSanPham.TaoTonBanDau(db,id);
            await db.Audit(actor,"TAO_BIEN_THE","BienTheSanPham",id,sku);
            return new { id };
        },token));

    // Khóa biến thể, kiểm tra điều kiện sửa và giao dịch cũ rồi lưu giá, size, màu và trạng thái bán.
    public Task<object> UpdateVariant(long id,long actor,JsonElement body,CancellationToken token) => VariantWrite(() =>
        sql.Transaction(async db => {
            var old = await BienTheSanPham.KhoaDeCapNhat(db,id) ?? throw new ApiException("Không tìm thấy biến thể.",404);
            var active = body.Field("active").ValueKind switch {
                JsonValueKind.True => 1, JsonValueKind.False => 0, _ => Integer(body.Field("active"),0,1,"Trạng thái không hợp lệ.")
            };
            if (old.DangKinhDoanh && new[] {"sizeId","colorId","price","sku"}.Any(k=>body.TryGetProperty(k,out _)))
                throw new ApiException("Hãy ẩn biến thể trước khi sửa.",409);
            if (body.Text("sizeId").Length > 0 && body.Text("colorId").Length > 0) {
                var size = Id(body.Field("sizeId"));
                var color = Id(body.Field("colorId"));
                var daGiaoDich = await BienTheSanPham.DemDonHang(db,id) > 0;
                old.CapNhatThongTin((int)size,(int)color,VariantPrice(body),daGiaoDich);
                await old.LuuThongTin(db);
            }
            old.DatKinhDoanh(active == 1);
            await old.LuuTrangThai(db);
            await db.Audit(actor,"AN_HIEN_BIEN_THE","BienTheSanPham",id,active == 0 ? "false" : "true");
            return Ok;
        },token));

    // Chỉ xóa biến thể đã ẩn và đủ điều kiện về tồn, rồi ghi nhật ký.
    public Task<object> DeleteVariant(long id,long actor,CancellationToken token) =>
        sql.Transaction(async db => {
            var variant = await BienTheSanPham.KhoaDeCapNhat(db,id) ?? throw new ApiException("Không tìm thấy biến thể.",404);
            if (variant.DangKinhDoanh) throw new ApiException("Hãy ẩn biến thể trước khi xóa.",409);
            var stock = await TonKho.Khoa(db,id);
            if (stock is not null && (stock.SoLuongTon != 0 || stock.SoLuongDaPhanBo != 0))
                throw new ApiException("Biến thể còn tồn kho hoặc đang giữ hàng.",409);
            await TonKho.XoaTheoBienThe(db,id);
            await variant.Xoa(db);
            await db.Audit(actor,"XOA_BIEN_THE","BienTheSanPham",id,variant.SKU);
            return Ok;
        },token);
}
