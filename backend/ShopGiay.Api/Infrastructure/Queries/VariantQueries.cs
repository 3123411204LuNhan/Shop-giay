namespace ShopGiay.Infrastructure;

internal static class VariantQueries
{
    internal const string Variants = """
        SELECT b.BienTheID id,b.SanPhamID productId,b.KichCoID sizeId,b.MauSacID colorId,b.GiaBanRieng price,b.SKU sku,s.MaSanPham productCode,s.TenSanPham name,kc.GiaTri size,m.TenMau color,b.DangKinhDoanh active FROM BienTheSanPham b JOIN SanPham s ON s.SanPhamID=b.SanPhamID JOIN KichCo kc ON kc.KichCoID=b.KichCoID JOIN MauSac m ON m.MauSacID=b.MauSacID  {slot0} ORDER BY s.SanPhamID,b.BienTheID
        """;

    internal const string InsertVariant = """
        INSERT INTO BienTheSanPham(SanPhamID,SKU,KichCoID,MauSacID,GiaBanRieng) VALUES(?,?,?,?,?)
        """;

    internal const string CreateStock = """
        INSERT INTO TonKho(BienTheID) VALUES(?)
        """;

    internal const string LockVariant = """
        SELECT * FROM BienTheSanPham WHERE BienTheID=? FOR UPDATE
        """;

    internal const string CountVariantOrders = """
        SELECT COUNT(*) n FROM ChiTietDonHang WHERE BienTheID=?
        """;

    internal const string UpdateVariant = """
        UPDATE BienTheSanPham SET KichCoID=?,MauSacID=?,GiaBanRieng=? WHERE BienTheID=?
        """;

    internal const string SetVariantStatus = """
        UPDATE BienTheSanPham SET DangKinhDoanh=?,NgayCapNhat=UTC_TIMESTAMP() WHERE BienTheID=?
        """;

    internal const string LockStock = """
        SELECT SoLuongTon,SoLuongDaPhanBo FROM TonKho WHERE BienTheID=? FOR UPDATE
        """;

    internal const string RemoveStock = """
        DELETE FROM TonKho WHERE BienTheID=?
        """;

    internal const string RemoveVariant = """
        DELETE FROM BienTheSanPham WHERE BienTheID=?
        """;

    internal const string Sizes = """
        SELECT KichCoID id,GiaTri name FROM KichCo ORDER BY ThuTu,CAST(GiaTri AS DECIMAL(8,2))
        """;

    internal const string AddSize = """
        INSERT INTO KichCo(HeSize,GiaTri,ThuTu) VALUES('EU',?,?) ON DUPLICATE KEY UPDATE DangHoatDong=1
        """;

    internal const string SizeByValue = """
        SELECT KichCoID id,GiaTri name FROM KichCo WHERE HeSize='EU' AND GiaTri=?
        """;

    internal const string AddColor = """
        INSERT INTO MauSac(TenMau,MaHex) VALUES(?,?) ON DUPLICATE KEY UPDATE DangHoatDong=1
        """;

    internal const string ColorByName = """
        SELECT MauSacID id,TenMau name FROM MauSac WHERE TenMau=?
        """;

    internal const string AllColors = """
        SELECT MauSacID id,TenMau name FROM MauSac
        """;
}
