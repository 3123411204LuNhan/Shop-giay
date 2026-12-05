using ShopGiay.Entity;
using ShopGiay.Infrastructure;

namespace ShopGiay.Control;

public sealed class CartControl(Sql sql)
{
    // Tìm giỏ của tài khoản rồi trả danh sách sản phẩm để giao diện hiển thị.
    public Task<List<dynamic>> Read(long account,CancellationToken token) =>
        sql.Transaction(async db => await DocHienThi(db,(await GioHang.LayHoacTao(db,account)).GioHangID),token);

    // Kiểm tra tồn, nạp giỏ và áp dụng số lượng mới. Số lượng 0 xóa dòng, cập nhật giỏ không giữ kho.
    public Task<bool> Update(long account,long variant,int quantity,CancellationToken token) =>
        sql.Transaction(async db => {
            if (quantity > 0 && (await TonKho.TonDangBan(db,variant))?.ConDuHang(quantity) != true) return false;
            var cart = await GioHang.LayHoacTao(db,account);
            await GioHang.NapChiTiet(db,cart);
            if (quantity > 0) await ChiTietGioHang.Luu(db,cart.DatSoLuong(variant,quantity));
            else if (cart.XoaSanPham(variant)) await GioHang.XoaDong(db,cart.GioHangID,variant);
            return true;
        },token);

    // Đọc dữ liệu hiển thị, gồm giá hiện tại và ảnh ưu tiên cho từng biến thể.
    private static Task<List<dynamic>> DocHienThi(SqlSession db,long id) =>
        db.Rows("""
            SELECT ct.BienTheID variantId,ct.SoLuong quantity,s.TenSanPham name,COALESCE(b.GiaBanRieng,s.GiaBan) price,
                   kc.GiaTri size,m.TenMau color,k.SoLuongKhaDung stock,
                   (SELECT h.DuongDan FROM HinhAnhSanPham h WHERE h.SanPhamID=s.SanPhamID
                    ORDER BY h.LaAnhChinh DESC,h.ThuTu,h.HinhAnhID LIMIT 1) image
            FROM ChiTietGioHang ct JOIN BienTheSanPham b ON b.BienTheID=ct.BienTheID
            JOIN SanPham s ON s.SanPhamID=b.SanPhamID JOIN KichCo kc ON kc.KichCoID=b.KichCoID
            JOIN MauSac m ON m.MauSacID=b.MauSacID JOIN TonKho k ON k.BienTheID=b.BienTheID
            WHERE ct.GioHangID=?
            """,id);
}
