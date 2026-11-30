using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.VariantQueries;

namespace ShopGiay.Entity;

public sealed class MauSac
{
    public int MauSacID { get; init; }
    public required string TenMau { get; init; }
    public string? MaHex { get; init; }
    public bool DangHoatDong { get; init; }

    public static Task<List<dynamic>> DocDanhSach(SqlSession db) => db.Rows(AllColors);
    public static Task ThemNeuChuaCo(SqlSession db,string name,string? hex) => db.Execute(AddColor,name,hex);
    public static Task<dynamic?> TimTheoTen(SqlSession db,string name) => db.One(ColorByName,name);
}
