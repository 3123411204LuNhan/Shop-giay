using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class ChiTietGioHang
{
    public long GioHangID { get; init; }
    public long BienTheID { get; init; }
    public int SoLuong { get; private set; }
    public DateTime NgayThem { get; init; }
    public DateTime NgayCapNhat { get; init; }

    // Kiểm tra số lượng dương rồi thay số lượng của dòng giỏ.
    public void CapNhatSoLuong(int soLuong)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(soLuong);
        SoLuong = soLuong;
    }

    // Lưu dòng mới hoặc đặt lại số lượng của dòng đang có theo khóa giỏ và biến thể.
    public static Task Luu(SqlSession db,ChiTietGioHang dong) =>
        db.Execute("""
            INSERT INTO ChiTietGioHang(GioHangID,BienTheID,SoLuong) VALUES(?,?,?)
            ON DUPLICATE KEY UPDATE SoLuong=VALUES(SoLuong),NgayCapNhat=UTC_TIMESTAMP()
            """,dong.GioHangID,dong.BienTheID,dong.SoLuong);
}
