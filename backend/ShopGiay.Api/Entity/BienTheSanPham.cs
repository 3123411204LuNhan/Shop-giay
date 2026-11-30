using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.VariantQueries;

namespace ShopGiay.Entity;

public sealed class BienTheSanPham
{
    public long BienTheID { get; init; }
    public long SanPhamID { get; init; }
    public required string SKU { get; init; }
    public int KichCoID { get; private set; }
    public int MauSacID { get; private set; }
    public decimal? GiaBanRieng { get; private set; }
    public bool DangKinhDoanh { get; private set; }
    public DateTime NgayTao { get; init; }
    public DateTime NgayCapNhat { get; init; }

    // Đọc danh sách biến thể cho màn hình quản lý, có thể lọc theo sản phẩm.
    public static Task<List<dynamic>> DocDanhSach(SqlSession db,long? productId) =>
        db.Rows(Variants.Replace("{slot0}",productId is null ? "" : "WHERE b.SanPhamID=?"),
            productId is null ? [] : [productId.Value]);

    // Đọc và khóa biến thể trước khi thay đổi.
    public static Task<BienTheSanPham?> KhoaDeCapNhat(SqlSession db,long id) => db.One<BienTheSanPham>(LockVariant,id);

    // Tạo biến thể rồi trả ID MySQL cấp.
    public Task<long> Them(SqlSession db) => db.Insert(InsertVariant,SanPhamID,SKU,KichCoID,MauSacID,GiaBanRieng);

    // Lưu size, màu và giá riêng sau khi Entity xác nhận điều kiện nghiệp vụ.
    public Task LuuThongTin(SqlSession db) => db.Execute(UpdateVariant,KichCoID,MauSacID,GiaBanRieng,BienTheID);

    // Lưu trạng thái kinh doanh.
    public Task LuuTrangThai(SqlSession db) => db.Execute(SetVariantStatus,DangKinhDoanh,BienTheID);
    public static async Task<bool> TonTai(SqlSession db,long id) => await db.Value<int>("SELECT EXISTS(SELECT 1 FROM BienTheSanPham WHERE BienTheID=?)",id) != 0;
    public static Task<long> DemDonHang(SqlSession db,long id) => db.Value<long>(CountVariantOrders,id);
    public static Task TaoTonBanDau(SqlSession db,long id) => db.Execute(CreateStock,id);
    public Task Xoa(SqlSession db) => db.Execute(RemoveVariant,BienTheID);

    // Chọn giá riêng nếu biến thể có giá, nếu không dùng giá sản phẩm.
    public static decimal LayGiaHienTai(decimal? giaRieng, decimal giaSanPham) => giaRieng ?? giaSanPham;

    // Chặn đổi size hoặc màu của biến thể đã giao dịch rồi cập nhật thông tin bán.
    public void CapNhatThongTin(int size,int color,decimal? gia,bool daGiaoDich)
    {
        if (daGiaoDich && (size != KichCoID || color != MauSacID))
            throw new DomainRuleException("Biến thể đã giao dịch không được đổi size/màu. Hãy tạo biến thể mới.");
        (KichCoID,MauSacID,GiaBanRieng) = (size,color,gia);
    }

    // Ẩn hoặc mở bán biến thể để các luồng tra cứu và checkout áp dụng trạng thái mới.
    public void DatKinhDoanh(bool active) => DangKinhDoanh = active;
}
