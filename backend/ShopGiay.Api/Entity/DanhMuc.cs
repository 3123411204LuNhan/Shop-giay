using ShopGiay.Infrastructure;

namespace ShopGiay.Entity;

public sealed class DanhMuc
{
    public int DanhMucID { get; init; }
    public string TenDanhMuc { get; private set; } = "";
    public string? MoTa { get; init; }
    public string? HinhAnh { get; init; }
    public bool DangHoatDong { get; private set; }
    public bool LaBanNhap { get; private set; }
    public DateTime NgayTao { get; init; }
    public DateTime NgayCapNhat { get; init; }

    // Đổi tên phân loại và đồng bộ cờ nháp khi bật hoặc ẩn.
    public void CapNhat(string ten,bool active) =>
        (TenDanhMuc,DangHoatDong,LaBanNhap) = (ten,active,!active);

    // Lưu phân loại trong giao dịch do Control cung cấp.
    public static async Task<long> Luu(SqlSession db,DanhMuc item)
    {
        if (item.DanhMucID == 0)
            return await db.Insert("INSERT INTO DanhMuc(TenDanhMuc,MoTa,DangHoatDong,LaBanNhap) VALUES(?,?,?,?)",
                item.TenDanhMuc,item.MoTa,item.DangHoatDong,item.LaBanNhap);
        await db.Execute("UPDATE DanhMuc SET TenDanhMuc=?,DangHoatDong=?,LaBanNhap=?,NgayCapNhat=UTC_TIMESTAMP() WHERE DanhMucID=?",
            item.TenDanhMuc,item.DangHoatDong,item.LaBanNhap,item.DanhMucID);
        return item.DanhMucID;
    }
}
