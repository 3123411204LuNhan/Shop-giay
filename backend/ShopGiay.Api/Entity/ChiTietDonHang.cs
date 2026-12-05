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

    // Lưu thông tin, số lượng và giá tại thời điểm mua để đối soát về sau.
    public static Task<long> Them(SqlSession db,ChiTietDonHang line) =>
        db.Insert("""
            INSERT INTO ChiTietDonHang(DonHangID,BienTheID,MaSanPhamLucMua,SKULucMua,TenSanPhamLucMua,KichCoLucMua,
                MauSacLucMua,DanhMucLucMua,ThuongHieuLucMua,SoLuong,DonGia,TienGiamPhanBo)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
            """,line.DonHangID,line.BienTheID,line.MaSanPhamLucMua,line.SKULucMua,line.TenSanPhamLucMua,
            line.KichCoLucMua,line.MauSacLucMua,line.DanhMucLucMua,line.ThuongHieuLucMua,line.SoLuong,line.DonGia,line.TienGiamPhanBo);
}
