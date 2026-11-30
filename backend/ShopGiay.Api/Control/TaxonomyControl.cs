using System.Text.Json;
using ShopGiay.Entity;
using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.ApiInput;

namespace ShopGiay.Control;

public sealed class TaxonomyControl(Sql sql)
{
    // Gộp danh mục, thương hiệu, size và màu cho các biểu mẫu quản lý dùng chung.
    public Task<object> Lookups(CancellationToken token) => sql.Run<object>(async db => new {
        categories = await DanhMuc.DocDanhSach(db), brands = await ThuongHieu.DocDanhSach(db),
        sizes = await KichCo.DocDanhSach(db), colors = await MauSac.DocDanhSach(db)
    },token);

    // Chỉ ánh xạ các nhóm phân loại được phép truy cập.
    private static (string Table,string Column) Taxonomy(string key) => key switch {
        "categories" => ("DanhMuc","DanhMucID"), "brands" => ("ThuongHieu","ThuongHieuID"),
        _ => throw new ApiException("Không tìm thấy mục.",404)
    };

    // Chuẩn hóa trạng thái, tạo hoặc cập nhật Entity phân loại rồi ghi nhật ký.
    public Task<object> SaveTaxonomy(string key,long? id,long actor,JsonElement body,CancellationToken token)
    {
        var (table,_) = Taxonomy(key);
        var name = body.Required("name","tên");
        var status = body.Text("status").NullIfEmpty() ?? (body.IsSet("active")
            ? body.Text("active") is "true" or "True" or "1" ? "HOAT_DONG" : "AN"
            : id is null ? "HOAT_DONG" : "AN");
        if (status is not ("NHAP" or "HOAT_DONG" or "AN")) throw new ApiException("Trạng thái không hợp lệ.");
        var active = status == "HOAT_DONG";
        return sql.Transaction<object>(async db => {
            var description = body.Text("description");
            long saved;
            if (key == "categories") {
                var category = new DanhMuc { DanhMucID = (int)(id ?? 0), MoTa = description };
                category.CapNhat(name,active);
                saved = await category.Luu(db);
            } else {
                var brand = new ThuongHieu { ThuongHieuID = (int)(id ?? 0), MoTa = description };
                brand.CapNhat(name,active);
                saved = await brand.Luu(db);
            }
            await db.Audit(actor,id is null ? "TAO_DANH_MUC" : "SUA_DANH_MUC",table,saved,name);
            return id is null ? new { id = saved } : Ok;
        },token);
    }

    // Chỉ xóa danh mục hoặc thương hiệu đã ẩn và ghi lại thao tác.
    public Task<object> DeleteTaxonomy(string key,long id,long actor,CancellationToken token) =>
        sql.Transaction(async db => {
            var (table,_) = Taxonomy(key);
            var hidden = key == "categories" ? await DanhMuc.KhoaTrangThai(db,(int)id) : await ThuongHieu.KhoaTrangThai(db,(int)id);
            if (hidden is null) throw new ApiException("Không tìm thấy mục cần xóa.",404);
            if (hidden == 0) throw new ApiException("Hãy ẩn mục này trước khi xóa.",409);
            if (key == "categories") await DanhMuc.Xoa(db,(int)id); else await ThuongHieu.Xoa(db,(int)id);
            await db.Audit(actor,"XOA_BAN_NHAP",table,id,"Xóa bản nháp");
            return Ok;
        },token);
}
