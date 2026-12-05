using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class ChiTietPhieuKho
{
    public long ChiTietPhieuKhoID { get; init; }
    public long PhieuKhoID { get; init; }
    public long BienTheID { get; init; }
    public int SoLuongThayDoi { get; init; }
    public decimal? DonGiaNhap { get; init; }
    public long? ChiTietDoiTraID { get; init; }
    public string? GhiChu { get; init; }
    public int? TonSoSach { get; init; }

    // Đọc các dòng theo mã biến thể để các giao dịch khóa tồn cùng thứ tự.
    public static Task<List<ChiTietPhieuKho>> KhoaTheoPhieu(SqlSession db,long id) =>
        db.Rows<ChiTietPhieuKho>(InventoryQueries.LockLines,id);
}
