using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.ProductQueries;
namespace ShopGiay.Entity;
public sealed class SanPham
{
    public long SanPhamID { get; init; }
    public string MaSanPham { get; private set; } = "";
    public string TenSanPham { get; private set; } = "";
    public string? MoTa { get; private set; }
    public decimal GiaBan { get; private set; }
    public int DanhMucID { get; private set; }
    public int ThuongHieuID { get; private set; }
    public string TrangThai { get; private set; } = "AN";
    public long? NguoiTaoID { get; init; }
    public DateTime NgayTao { get; init; }
    public DateTime NgayCapNhat { get; init; }

    // Ẩn/ ngừng kinh doanh sản phẩm.
    public static Task<SanPham?> KhoaDeCapNhat(SqlSession db,long SanPhamID) =>
        db.One<SanPham>(LockProduct,SanPhamID);
    // thêm sản phẩm mới.
    public Task<long> Them(SqlSession db) =>
        db.Insert(InsertProduct,MaSanPham,TenSanPham,MoTa,GiaBan,DanhMucID,ThuongHieuID,TrangThai,NguoiTaoID);
    // cập nhật/chỉnh sửa thông tin sản phẩm.
    public void CapNhatThongTin(string ma,string ten,string? moTa,decimal gia,int danhMuc,int thuongHieu) =>
        (MaSanPham,TenSanPham,MoTa,GiaBan,DanhMucID,ThuongHieuID) = (ma,ten,moTa,gia,danhMuc,thuongHieu);
    // Lưu nội dung.
    public Task LuuThongTin(SqlSession db) =>
        db.Execute(UpdateProduct,MaSanPham,TenSanPham,MoTa,GiaBan,DanhMucID,ThuongHieuID,SanPhamID);
    // Lưu riêng trạng thái kinh doanh.
    public Task LuuTrangThai(SqlSession db) =>
        db.Execute(SetProductStatus,TrangThai,SanPhamID);
    // Kiểm tra lịch sử đơn hàng.
    public static async Task<bool> DaPhatSinhDonHang(SqlSession db,long SanPhamID) =>
        await db.Value<int>(HasOrders,SanPhamID) != 0;
    //làm tròn theo đơn vị VNĐ.
    public static decimal ChuanHoaGia(decimal gia)
    {
        var rounded = Math.Round(gia,MidpointRounding.AwayFromZero);
        if (rounded <= 0 || gia > 10000000000m)
            throw new DomainRuleException("Giá bán phải lớn hơn 0 VNĐ sau khi làm tròn và không vượt quá 10 tỷ VNĐ.");
        return rounded;
    }
    // Chuyển trạng thái kinh doanh và chuẩn hóa tên trạng thái.
    public void DatTrangThai(string trangThai) => TrangThai = trangThai switch {
        "NHAP" => "AN",
        "AN" or "DANG_BAN" or "NGUNG_BAN" => trangThai,
        _ => throw new DomainRuleException("Trạng thái sản phẩm không hợp lệ.")
    };
}
