using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class TaiKhoan
{
    public long TaiKhoanID { get; init; }
    public required string TenDangNhap { get; init; }
    public string? SoDienThoai { get; private set; }
    public required string Email { get; init; }
    public string MatKhauHash { get; private set; } = "";
    public string HoTen { get; private set; } = "";
    public DateOnly? NgaySinh { get; init; }
    public string? GioiTinh { get; init; }
    public string? DiaChi { get; private set; }
    public string? AnhDaiDien { get; init; }
    public string TrangThai { get; private set; } = "HOAT_DONG";
    public bool EmailDaXacMinh { get; init; }
    public int SoLanDangNhapSai { get; private set; }
    public DateTime? KhoaDenLuc { get; private set; }
    public DateTime? LanDangNhapCuoi { get; init; }
    public DateTime? NgayDoiMatKhau { get; private set; }
    public DateTime NgayTao { get; init; }
    public DateTime NgayCapNhat { get; init; }

    // Tạo tài khoản với mật khẩu đã băm, dùng email làm tên đăng nhập ban đầu.
    public static TaiKhoan DangKy(string email,string hash,string name,string? phone = null) =>
        new() { Email = email, TenDangNhap = email, MatKhauHash = hash, HoTen = name, SoDienThoai = phone };

    // Từ chối đăng nhập nếu tài khoản bị khóa hoặc chưa hết thời gian khóa tạm.
    public bool CoTheDangNhap(DateTime thoiDiem) => TrangThai == "HOAT_DONG" && !(KhoaDenLuc > thoiDiem);

    // Thay bản băm và xóa số lần đăng nhập sai khi người dùng đã xác thực để đổi mật khẩu.
    public void DoiMatKhau(string hash,DateTime thoiDiem) =>
        (MatKhauHash,NgayDoiMatKhau,SoLanDangNhapSai,KhoaDenLuc) = (hash,thoiDiem,0,null);

    // Thay các thông tin cá nhân mà khách được phép chỉnh.
    public void CapNhatHoSo(string ten,string? dienThoai,string? diaChi) =>
        (HoTen,SoDienThoai,DiaChi) = (ten,dienThoai,diaChi);

    // Cập nhật tên và trạng thái quản trị sau khi Control kiểm tra quyền.
    public void CapNhatQuanTri(string ten,string trangThai) => (HoTen,TrangThai) = (ten,trangThai);

    private const string AccountFields = """
        SELECT TaiKhoanID,TenDangNhap,Email,MatKhauHash,HoTen,SoDienThoai,DiaChi,TrangThai,
            SoLanDangNhapSai,KhoaDenLuc,LanDangNhapCuoi,NgayDoiMatKhau FROM TaiKhoan
        """;


    // Tìm tài khoản còn tồn tại theo email hoặc tên đăng nhập.
    public static Task<TaiKhoan?> TimDangNhap(SqlSession db,string login) =>
        db.One<TaiKhoan>(AccountFields + " WHERE NgayXoa IS NULL AND (Email=? OR TenDangNhap=?)",login,login);

    // Khóa tài khoản hoạt động trước khi đặt lại mật khẩu hoặc sửa hồ sơ.
    public static Task<TaiKhoan?> KhoaHoatDong(SqlSession db,long id) =>
        db.One<TaiKhoan>(AccountFields + " WHERE TaiKhoanID=? AND TrangThai='HOAT_DONG' AND NgayXoa IS NULL FOR UPDATE",id);

    // Lưu tài khoản đã chuẩn hóa và băm mật khẩu trước khi cấp vai trò.
    public static Task<long> Them(SqlSession db,TaiKhoan taiKhoan) =>
        db.Insert("INSERT INTO TaiKhoan(TenDangNhap,Email,MatKhauHash,HoTen,SoDienThoai) VALUES(?,?,?,?,?)",
            taiKhoan.TenDangNhap,taiKhoan.Email,taiKhoan.MatKhauHash,taiKhoan.HoTen,taiKhoan.SoDienThoai);

    // Ghi các trường hồ sơ mà khách hàng được thay đổi.
    public static Task LuuHoSo(SqlSession db,TaiKhoan taiKhoan) =>
        db.Execute("UPDATE TaiKhoan SET HoTen=?,SoDienThoai=?,DiaChi=?,NgayCapNhat=UTC_TIMESTAMP() WHERE TaiKhoanID=?",
            taiKhoan.HoTen,taiKhoan.SoDienThoai,taiKhoan.DiaChi,taiKhoan.TaiKhoanID);

    // Lưu tên và trạng thái tài khoản sau khi Admin đã kiểm tra quy tắc phân quyền.
    public static Task LuuQuanTri(SqlSession db,TaiKhoan taiKhoan) =>
        db.Execute(UserQueries.UpdateProfile,taiKhoan.HoTen,taiKhoan.TrangThai,taiKhoan.TaiKhoanID);

    // Ghi bản băm và trạng thái khóa sau khi Entity đổi mật khẩu.
    public static Task LuuMatKhau(SqlSession db,TaiKhoan taiKhoan) =>
        db.Execute("UPDATE TaiKhoan SET MatKhauHash=?,NgayDoiMatKhau=?,SoLanDangNhapSai=?,KhoaDenLuc=? WHERE TaiKhoanID=?",
            taiKhoan.MatKhauHash,taiKhoan.NgayDoiMatKhau,taiKhoan.SoLanDangNhapSai,taiKhoan.KhoaDenLuc,taiKhoan.TaiKhoanID);

    // Đọc tài khoản quản trị đang cần cập nhật hoặc xóa mềm.
    public static Task<TaiKhoan?> KhoaDeQuanTri(SqlSession db,long id) =>
        db.One<TaiKhoan>(AccountFields + " WHERE TaiKhoanID=? AND NgayXoa IS NULL FOR UPDATE",id);
}
