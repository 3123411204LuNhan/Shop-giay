namespace ShopGiay.Infrastructure;

internal static class ProductQueries
{
    private const string productSelect = """
        SELECT s.SanPhamID id,s.MaSanPham code,s.TenSanPham name,s.MoTa description,s.GiaBan price,s.DanhMucID categoryId,s.ThuongHieuID brandId,s.TrangThai status,
         d.TenDanhMuc category,t.TenThuongHieu brand,(SELECT DuongDan FROM HinhAnhSanPham h WHERE h.SanPhamID=s.SanPhamID ORDER BY LaAnhChinh DESC,ThuTu,HinhAnhID LIMIT 1) image,
         COALESCE((SELECT SUM(k.SoLuongKhaDung) FROM BienTheSanPham b JOIN TonKho k ON k.BienTheID=b.BienTheID WHERE b.SanPhamID=s.SanPhamID AND b.DangKinhDoanh=1),0) stock,
         EXISTS(SELECT 1 FROM ChiTietDonHang ct JOIN BienTheSanPham b ON b.BienTheID=ct.BienTheID WHERE b.SanPhamID=s.SanPhamID) hasOrders
         FROM SanPham s JOIN DanhMuc d ON d.DanhMucID=s.DanhMucID JOIN ThuongHieu t ON t.ThuongHieuID=s.ThuongHieuID
        """;

    internal const string Products = productSelect + """
         ORDER BY s.SanPhamID DESC
        """;

    internal const string ProductStock = """
        SELECT k.SoLuongTon,k.SoLuongDaPhanBo FROM BienTheSanPham b JOIN TonKho k ON k.BienTheID=b.BienTheID WHERE b.SanPhamID=? FOR UPDATE
        """;

    internal const string ProductImages = """
        SELECT DuongDan url FROM HinhAnhSanPham WHERE SanPhamID=?
        """;

    internal const string DeleteImages = """
        DELETE FROM HinhAnhSanPham WHERE SanPhamID=?
        """;

    internal const string DeleteStock = """
        DELETE k FROM TonKho k JOIN BienTheSanPham b ON b.BienTheID=k.BienTheID WHERE b.SanPhamID=?
        """;

    internal const string DeleteVariants = """
        DELETE FROM BienTheSanPham WHERE SanPhamID=?
        """;

    internal const string InsertProduct = """
        INSERT INTO SanPham(MaSanPham,TenSanPham,MoTa,GiaBan,DanhMucID,ThuongHieuID,TrangThai,NguoiTaoID) VALUES(?,?,?,?,?,?,?,?)
        """;

    internal const string InsertImage = """
        INSERT INTO HinhAnhSanPham(SanPhamID,DuongDan,LaAnhChinh) VALUES(?,?,1)
        """;

    internal const string LockProduct = """
        SELECT * FROM SanPham WHERE SanPhamID=? FOR UPDATE
        """;

    internal const string LockImage = """
        SELECT HinhAnhID id,DuongDan image,BienTheID variant FROM HinhAnhSanPham WHERE SanPhamID=? ORDER BY LaAnhChinh DESC,ThuTu,HinhAnhID LIMIT 1 FOR UPDATE
        """;

    internal const string UpdateProduct = """
        UPDATE SanPham SET MaSanPham=?,TenSanPham=?,MoTa=?,GiaBan=?,DanhMucID=?,ThuongHieuID=?,
            NgayCapNhat=UTC_TIMESTAMP(),PhienBan=PhienBan+1 WHERE SanPhamID=?
        """;

    internal const string UpdateImage = """
        UPDATE HinhAnhSanPham SET DuongDan=?,LaAnhChinh=1 WHERE HinhAnhID=?
        """;

    internal const string RemoveImage = """
        DELETE FROM HinhAnhSanPham WHERE HinhAnhID=?
        """;

    internal const string ClearPrimaryImage = """
        UPDATE HinhAnhSanPham SET LaAnhChinh=0 WHERE SanPhamID=? AND LaAnhChinh=1
        """;

    internal const string SetProductStatus = """
        UPDATE SanPham SET TrangThai=?,NgayCapNhat=UTC_TIMESTAMP(),PhienBan=PhienBan+1 WHERE SanPhamID=?
        """;

    internal const string LockHiddenProduct = """
        SELECT (TrangThai='AN') FROM SanPham WHERE SanPhamID=? FOR UPDATE
        """;

    internal const string HasOrders = """
        SELECT EXISTS(SELECT 1 FROM ChiTietDonHang ct JOIN BienTheSanPham b ON b.BienTheID=ct.BienTheID WHERE b.SanPhamID=?)
        """;

    internal const string DeleteProduct = """
        DELETE FROM SanPham WHERE SanPhamID=?
        """;
}
