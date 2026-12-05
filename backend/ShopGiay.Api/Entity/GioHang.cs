using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class GioHang
{
    public long GioHangID { get; init; }
    public long? TaiKhoanID { get; init; }
    public byte[]? MaPhienHash { get; init; }
    public DateTime NgayTao { get; init; }
    public DateTime NgayCapNhat { get; init; }
    public DateTime? HetHanLuc { get; init; }
    private List<ChiTietGioHang> chiTiet = [];

    // Nhận các dòng hiện có của giỏ trước khi áp dụng thay đổi.
    public void NapChiTiet(List<ChiTietGioHang> cacDong) => chiTiet = cacDong;

    // Tìm dòng theo biến thể, tạo nếu chưa có rồi đặt số lượng cuối cùng.
    public ChiTietGioHang DatSoLuong(long bienTheId,int soLuong)
    {
        var dong = chiTiet.Find(x => x.BienTheID == bienTheId);
        if (dong is null) {
            dong = new ChiTietGioHang { GioHangID = GioHangID, BienTheID = bienTheId };
            dong.CapNhatSoLuong(soLuong);
            chiTiet.Add(dong);
        } else dong.CapNhatSoLuong(soLuong);
        return dong;
    }

    // Xóa dòng của biến thể và báo có cần lưu thao tác xóa hay không.
    public bool XoaSanPham(long bienTheId) => chiTiet.RemoveAll(x => x.BienTheID == bienTheId) > 0;

    // Dùng khóa duy nhất theo tài khoản để tạo hoặc lấy giỏ trong giao dịch hiện tại.
    public static async Task<GioHang> LayHoacTao(SqlSession db,long account)
    {
        await db.Execute("INSERT INTO GioHang(TaiKhoanID) VALUES(?) ON DUPLICATE KEY UPDATE TaiKhoanID=VALUES(TaiKhoanID)",account);
        return await db.One<GioHang>("SELECT * FROM GioHang WHERE TaiKhoanID=? FOR UPDATE",account)
            ?? throw new InvalidOperationException("Không đọc được giỏ của tài khoản.");
    }

    // Đọc các dòng thuộc đúng giỏ rồi nạp chúng vào đối tượng giỏ.
    public static async Task NapChiTiet(SqlSession db,GioHang gioHang) =>
        gioHang.NapChiTiet(await db.Rows<ChiTietGioHang>("SELECT * FROM ChiTietGioHang WHERE GioHangID=? FOR UPDATE",gioHang.GioHangID));

    // Xóa dòng đã được đối tượng giỏ loại khỏi danh sách.
    public static Task XoaDong(SqlSession db,long cart,long variant) =>
        db.Execute("DELETE FROM ChiTietGioHang WHERE GioHangID=? AND BienTheID=?",cart,variant);

    // Dọn các dòng của giỏ sau khi tạo đơn thành công trong cùng giao dịch.
    public static Task LamTrong(SqlSession db,long cart) =>
        db.Execute("DELETE FROM ChiTietGioHang WHERE GioHangID=?",cart);
}
