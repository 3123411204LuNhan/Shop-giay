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

    public static Task XoaTheoPhieu(SqlSession db,long receipt) => db.Execute("DELETE FROM ChiTietPhieuKho WHERE PhieuKhoID=?",receipt);
    public Task Them(SqlSession db) => db.Execute("INSERT INTO ChiTietPhieuKho(PhieuKhoID,BienTheID,SoLuongThayDoi,DonGiaNhap,TonSoSach) VALUES(?,?,?,?,?)",
        PhieuKhoID,BienTheID,SoLuongThayDoi,DonGiaNhap,TonSoSach);
    public static Task<long> ThemHangHoan(SqlSession db,long receipt,long variant,int quantity,string note) =>
        db.Insert("INSERT INTO ChiTietPhieuKho(PhieuKhoID,BienTheID,SoLuongThayDoi,GhiChu) VALUES(?,?,?,?)",receipt,variant,quantity,note);
}
