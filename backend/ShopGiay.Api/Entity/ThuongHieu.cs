using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class ThuongHieu
{
    public int ThuongHieuID { get; init; }
    public string TenThuongHieu { get; private set; } = "";
    public string? MoTa { get; init; }
    public string? HinhAnh { get; init; }
    public bool DangHoatDong { get; private set; }
    public bool LaBanNhap { get; private set; }
    public DateTime NgayTao { get; init; }
    public DateTime NgayCapNhat { get; init; }

    // Đổi tên phân loại và đồng bộ cờ nháp khi bật hoặc ẩn.
    public void CapNhat(string ten,bool active) =>
        (TenThuongHieu,DangHoatDong,LaBanNhap) = (ten,active,!active);

    // Lưu phân loại trong giao dịch do Control cung cấp.
    public static async Task<long> Luu(SqlSession db,ThuongHieu item)
    {
        if (item.ThuongHieuID == 0)
            return await db.Insert("INSERT INTO ThuongHieu(TenThuongHieu,MoTa,DangHoatDong,LaBanNhap) VALUES(?,?,?,?)",
                item.TenThuongHieu,item.MoTa,item.DangHoatDong,item.LaBanNhap);
        await db.Execute("UPDATE ThuongHieu SET TenThuongHieu=?,DangHoatDong=?,LaBanNhap=?,NgayCapNhat=UTC_TIMESTAMP() WHERE ThuongHieuID=?",
            item.TenThuongHieu,item.DangHoatDong,item.LaBanNhap,item.ThuongHieuID);
        return item.ThuongHieuID;
    }
}
