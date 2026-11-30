using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.InventoryQueries;

namespace ShopGiay.Entity;

public sealed class PhieuKho
{
    public long PhieuKhoID { get; init; }
    public required string MaPhieu { get; init; }
    public Guid MaChongLap { get; init; }
    public required string LoaiPhieu { get; init; }
    public string? MaChungTuThamChieu { get; init; }
    public required string LyDo { get; init; }
    public long NguoiThucHienID { get; init; }
    public string? NhaCungCap { get; init; }
    public DateTime NgayTao { get; init; }
    public string TrangThai { get; private set; } = "NHAP";
    public DateTime? NgayXacNhan { get; private set; }
    public long? NguoiXacNhanID { get; private set; }

    // Khóa phiếu trước khi cập nhật bản nháp hoặc trạng thái.
    public static Task<PhieuKho?> KhoaDeCapNhat(SqlSession db,long id) => db.One<PhieuKho>(LockReceipt,id);

    // Tạo phiếu nhập kho ở trạng thái nháp.
    public static Task<long> TaoBanNhap(SqlSession db,string code,string request,string type,string? reference,string reason,long actor,string? supplier) =>
        db.Insert("INSERT INTO PhieuKho(MaPhieu,MaChongLap,LoaiPhieu,MaChungTuThamChieu,LyDo,NguoiThucHienID,TrangThai,NhaCungCap) VALUES(?,?,?,?,?,?,'NHAP',?)",
            code,request,type,reference,reason,actor,supplier);

    public static Task<long> TaoPhieuHoanGiao(SqlSession db,string reason,long actor,long order) =>
        db.Insert("INSERT INTO PhieuKho(MaPhieu,MaChongLap,LoaiPhieu,LyDo,NguoiThucHienID,TrangThai,NgayXacNhan,NguoiXacNhanID,DonHangID) VALUES(?,?,'NHAN_TRA',?,?,'DA_XAC_NHAN',UTC_TIMESTAMP(),?,?)",
            "GH-"+Guid.NewGuid(),Guid.NewGuid().ToString(),reason,actor,actor,order);

    // Lưu nội dung phiếu còn nháp.
    public Task LuuBanNhap(SqlSession db,string type,string? reference,string reason,string? supplier) =>
        db.Execute("UPDATE PhieuKho SET LoaiPhieu=?,MaChungTuThamChieu=?,LyDo=?,NhaCungCap=? WHERE PhieuKhoID=?",type,reference,reason,supplier,PhieuKhoID);

    // Lưu trạng thái xác nhận hoặc hủy phiếu.
    public Task LuuTrangThai(SqlSession db) =>
        db.Execute("UPDATE PhieuKho SET TrangThai=?,NgayXacNhan=?,NguoiXacNhanID=? WHERE PhieuKhoID=?",TrangThai,NgayXacNhan,NguoiXacNhanID,PhieuKhoID);

    public static Task<List<ChiTietPhieuKho>> TaiDong(SqlSession db,long id) => db.Rows<ChiTietPhieuKho>(LockLines,id);

    // Cho phép chỉnh sửa và chuyển trạng thái khi phiếu còn nháp.
    public bool LaPhieuNhap() => TrangThai == "NHAP";

    // Đánh dấu phiếu đã xác nhận và ghi người thực hiện. Trả false nếu phiếu đã xác nhận.
    public bool HoanTatPhieu(long actor,DateTime thoiDiem)
    {
        if (TrangThai == "DA_XAC_NHAN") return false;
        if (!LaPhieuNhap()) throw new DomainRuleException("Phiếu đã hủy không thể xác nhận.");
        TrangThai = "DA_XAC_NHAN";
        NguoiXacNhanID = actor;
        NgayXacNhan = thoiDiem;
        return true;
    }

    // Chỉ hủy phiếu nháp. Phiếu đã hủy trả false để không ghi nhật ký lần nữa.
    public bool Huy()
    {
        if (TrangThai == "DA_HUY") return false;
        if (!LaPhieuNhap()) throw new DomainRuleException("Không hủy phiếu đã ghi sổ.");
        TrangThai = "DA_HUY";
        return true;
    }
}
