using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class ChiTietDonHang
{
    public long ChiTietDonHangID { get; init; }
    public long DonHangID { get; init; }
    public long BienTheID { get; init; }
    public required string MaSanPhamLucMua { get; init; }
    public required string SKULucMua { get; init; }
    public required string TenSanPhamLucMua { get; init; }
    public required string KichCoLucMua { get; init; }
    public required string MauSacLucMua { get; init; }
    public required string DanhMucLucMua { get; init; }
    public required string ThuongHieuLucMua { get; init; }
    public int SoLuong { get; init; }
    public decimal DonGia { get; init; }
    public decimal TienGiamPhanBo { get; init; }
    public decimal ThanhTien { get; init; }

    // Lưu snapshot sản phẩm, biến thể, giá và giảm giá tại thời điểm mua.
    public Task<long> Them(SqlSession db) => db.Insert("""
        INSERT INTO ChiTietDonHang(DonHangID,BienTheID,MaSanPhamLucMua,SKULucMua,TenSanPhamLucMua,KichCoLucMua,
            MauSacLucMua,DanhMucLucMua,ThuongHieuLucMua,SoLuong,DonGia,TienGiamPhanBo)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
        """,DonHangID,BienTheID,MaSanPhamLucMua,SKULucMua,TenSanPhamLucMua,KichCoLucMua,MauSacLucMua,
        DanhMucLucMua,ThuongHieuLucMua,SoLuong,DonGia,TienGiamPhanBo);
    public static Task<List<ChiTietDonHang>> KhoaTheoDon(SqlSession db,long order) =>
        db.Rows<ChiTietDonHang>("SELECT * FROM ChiTietDonHang WHERE DonHangID=? ORDER BY BienTheID FOR UPDATE",order);
}
