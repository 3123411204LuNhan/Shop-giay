using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.VariantQueries;

namespace ShopGiay.Entity;

public sealed class KichCo
{
    public int KichCoID { get; init; }
    public required string HeSize { get; init; }
    public required string GiaTri { get; init; }
    public int ThuTu { get; init; }
    public bool DangHoatDong { get; init; }

    public static Task<List<dynamic>> DocDanhSach(SqlSession db) => db.Rows(Sizes);
    public static Task ThemNeuChuaCo(SqlSession db,string value,decimal order) => db.Execute(AddSize,value,order);
    public static Task<dynamic?> TimTheoGiaTri(SqlSession db,string value) => db.One(SizeByValue,value);
}
