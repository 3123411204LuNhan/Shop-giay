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

    public static Task<List<dynamic>> DocDanhSach(SqlSession db) =>
        db.Rows("SELECT ThuongHieuID id,TenThuongHieu name,DangHoatDong active,LaBanNhap draft FROM ThuongHieu");

    public Task<long> Luu(SqlSession db) =>
        Luu(db,ThuongHieuID,"ThuongHieu","ThuongHieuID","TenThuongHieu",TenThuongHieu,MoTa,DangHoatDong,LaBanNhap);

    public static Task<int?> KhoaTrangThai(SqlSession db,int id) => db.Value<int?>("SELECT (DangHoatDong=0) FROM ThuongHieu WHERE ThuongHieuID=? FOR UPDATE",id);
    public static Task Xoa(SqlSession db,int id) => db.Execute("DELETE FROM ThuongHieu WHERE ThuongHieuID=?",id);

    private static async Task<long> Luu(SqlSession db,int id,string table,string key,string column,string name,string? description,bool active,bool draft)
    {
        if (id == 0) return await db.Insert($"INSERT INTO {table}({column},MoTa,DangHoatDong,LaBanNhap) VALUES(?,?,?,?)",name,description,active,draft);
        await db.Execute($"UPDATE {table} SET {column}=?,DangHoatDong=?,LaBanNhap=?,NgayCapNhat=UTC_TIMESTAMP() WHERE {key}=?",name,active,draft,id);
        return id;
    }
}
