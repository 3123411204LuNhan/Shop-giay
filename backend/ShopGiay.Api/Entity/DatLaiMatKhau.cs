using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class DatLaiMatKhau
{
    public long YeuCauID { get; init; }
    public long TaiKhoanID { get; init; }
    public required byte[] TokenHash { get; init; }
    public byte[]? MaXacMinhHash { get; init; }
    public DateTime NgayTao { get; init; }
    public DateTime HetHanLuc { get; init; }
    public DateTime? DaSuDungLuc { get; private set; }
    public int SoLanThu { get; private set; }

    // Kiểm tra mã còn hạn, chưa sử dụng và chưa đạt giới hạn nhập sai.
    public bool ConHieuLuc(DateTime thoiDiem) => DaSuDungLuc is null && HetHanLuc > thoiDiem && SoLanThu < 5;

    // Ghi thêm một lần nhập sai và khóa mã ở lần thứ năm.
    public void GhiLanSai(DateTime thoiDiem)
    {
        SoLanThu++;
        if (SoLanThu >= 5) DanhDauDaSuDung(thoiDiem);
    }

    // Vô hiệu mã vừa xác minh để không đổi thành token đặt lại lần nữa.
    public void DanhDauDaSuDung(DateTime thoiDiem) => DaSuDungLuc = thoiDiem;

    // Khóa mã còn hạn sau khi Control đã khóa tài khoản sở hữu.
    public static Task<DatLaiMatKhau?> Khoa(SqlSession db,byte[] hash) =>
        db.One<DatLaiMatKhau>("SELECT * FROM DatLaiMatKhau WHERE TokenHash=? AND DaSuDungLuc IS NULL AND HetHanLuc>UTC_TIMESTAMP() FOR UPDATE",hash);

    // Tạo yêu cầu xác minh hoặc token đổi mật khẩu với bản băm và thời hạn 10 phút.
    public static Task Them(SqlSession db,DatLaiMatKhau reset) =>
        db.Execute("INSERT INTO DatLaiMatKhau(TaiKhoanID,TokenHash,MaXacMinhHash,HetHanLuc) VALUES(?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 10 MINUTE))",
            reset.TaiKhoanID,reset.TokenHash,reset.MaXacMinhHash);

    // Lưu số lần thử và trạng thái sử dụng để yêu cầu khác không thể dùng lại mã.
    public static Task Luu(SqlSession db,DatLaiMatKhau reset) =>
        db.Execute("UPDATE DatLaiMatKhau SET SoLanThu=?,DaSuDungLuc=? WHERE YeuCauID=?",
            reset.SoLanThu,reset.DaSuDungLuc,reset.YeuCauID);
}
