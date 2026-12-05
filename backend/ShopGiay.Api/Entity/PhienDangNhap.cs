using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class PhienDangNhap
{
    public Guid PhienID { get; init; }
    public long TaiKhoanID { get; init; }
    public required byte[] TokenHash { get; init; }
    public DateTime NgayTao { get; init; }
    public DateTime HetHanLuc { get; init; }
    public DateTime? ThuHoiLuc { get; private set; }
    public string? DiaChiIP { get; init; }
    public string? UserAgent { get; init; }

    // Phiên còn dùng được khi chưa bị thu hồi và chưa hết hạn.
    public bool ConHieuLuc(DateTime thoiDiem) => ThuHoiLuc is null && HetHanLuc > thoiDiem;

    // Đánh dấu phiên đã kết thúc khi khách đăng xuất.
    public void ThuHoi(DateTime thoiDiem) => ThuHoiLuc = thoiDiem;

    // Tạo phiên với bản băm token và thời hạn do luồng đăng nhập thiết lập.
    public static Task Them(SqlSession db,PhienDangNhap phien) =>
        db.Execute("INSERT INTO PhienDangNhap(TaiKhoanID,TokenHash,HetHanLuc) VALUES(?,?,?)",
            phien.TaiKhoanID,phien.TokenHash,phien.HetHanLuc);

    // Khóa phiên theo băm token để đăng xuất hoặc xác thực lần cuối trước khi đổi mật khẩu.
    public static Task<PhienDangNhap?> Khoa(SqlSession db,byte[] hash) =>
        db.One<PhienDangNhap>("SELECT * FROM PhienDangNhap WHERE TokenHash=? FOR UPDATE",hash);

    // Lưu thời điểm thu hồi của phiên đã bị kết thúc.
    public static Task Luu(SqlSession db,PhienDangNhap phien) =>
        db.Execute("UPDATE PhienDangNhap SET ThuHoiLuc=? WHERE PhienID=?",phien.ThuHoiLuc,phien.PhienID);
}
