using System.Globalization;
using System.Text.Json;
using MySqlConnector;
using ShopGiay.Entity;
using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.ApiInput;
using Q = ShopGiay.Infrastructure.ProductQueries;
namespace ShopGiay.Control;
public sealed class ProductControl(Sql sql,ImageStore images)
{
    // xem danh sách sản phầm bên manager
    public Task<List<dynamic>> Products(CancellationToken token) => sql.Run(db => db.Rows(Q.Products),token);
     // Tạo sản phẩm mới.
    public async Task<object> CreateProduct(long actor,JsonElement body,Upload? image,CancellationToken token)
    {
        if (body.ValueKind != JsonValueKind.Object) throw new ApiException("Dữ liệu sản phẩm không hợp lệ.");
        var product = new SanPham { NguoiTaoID = actor };
        ApplyProductInfo(product,body,true);
        product.DatTrangThai(body.Text("status").NullIfEmpty() ?? "DANG_BAN");
        var imageUrl = ImageStore.Url(body.Text("image",1001),true);
        return await ProductWrite(() => images.WithUpload("products",image,save => sql.Transaction<object>(async db => {
            var id = await product.Them(db);
            var url = image is not null ? "/api/product-images/" + await save() : imageUrl;
            if (url.Length > 0) await db.Execute(Q.InsertImage,id,url);
            await db.Audit(actor,"TAO_SAN_PHAM","SanPham",id,product.TenSanPham);
            return new { id };
        },token),token));
    }
    // cập nhật/ chỉnh sửa thông tin sẩn phẩm.
    public async Task<object> UpdateProduct(long id,long actor,JsonElement body,Upload? image,CancellationToken token)
    {
        if (body.ValueKind != JsonValueKind.Object) throw new ApiException("Dữ liệu sản phẩm không hợp lệ.");
        if (body.TryGetProperty("status",out _))
            throw new ApiException("Dùng thao tác Đổi trạng thái để ẩn, ngừng kinh doanh hoặc mở bán sản phẩm.");
        string? replaced = null;
        var result = await ProductWrite(() => images.WithUpload("products",image,save => sql.Transaction(async db => {
            var product = await SanPham.KhoaDeCapNhat(db,id) ?? throw new ApiException("Không tìm thấy sản phẩm.",404);
            ApplyProductInfo(product,body,false);
            await product.LuuThongTin(db);
            var remove = body.Text("removeImage").Equals("true",StringComparison.OrdinalIgnoreCase);
            if (remove || image is not null || body.TryGetProperty("image",out _)) {
                var photo = await db.One(Q.LockImage,id);
                string original = photo is null ? "" : (string)photo.image;
                var url = image is not null ? "/api/product-images/" + await save()
                    : remove ? "" : ImageStore.Url(body.Text("image",1001),true);
                if (url != original) {
                    if (photo is not null && photo.variant is null) {
                        replaced = original;
                        if (url.Length > 0) await db.Execute(Q.UpdateImage,url,(long)photo.id);
                        else await db.Execute(Q.RemoveImage,(long)photo.id);
                    } else if (url.Length > 0) {
                        await db.Execute(Q.ClearPrimaryImage,id);
                        await db.Execute(Q.InsertImage,id,url);
                    }
                }
            }
            await db.Audit(actor,"SUA_SAN_PHAM","SanPham",id,product.TenSanPham);
            return Ok;
        },token),token));
        images.RemoveProduct(replaced);
        return result;
    }
    // Ẩn / ngùng kinh doanh / mở bán sản phẩm, ghi nhật ký và trả về trạng thái mới.
    public Task<object> ChangeProductStatus(long id,long actor,string status,CancellationToken token) =>
        sql.Transaction<object>(async db => {
            var product = await SanPham.KhoaDeCapNhat(db,id) ?? throw new ApiException("Không tìm thấy sản phẩm.",404);
            var previous = product.TrangThai;
            product.DatTrangThai(status);
            if (product.TrangThai != previous) {
                await product.LuuTrangThai(db);
                await db.Audit(actor,"DOI_TRANG_THAI_SAN_PHAM","SanPham",id,$"{previous} → {product.TrangThai}");
            }
            return new { ok = true, status = product.TrangThai };
        },token);
    // Kiểm tra dũ liệu.
    private static string RequiredText(JsonElement body,string key,string label,int maxLength)
    {
        var value = body.Text(key,maxLength+1);
        if (value.Length == 0) throw new ApiException($"Vui lòng nhập {label}.");
        if (value.Length > maxLength) throw new ApiException($"{label} không được vượt quá {maxLength} ký tự.");
        return value;
    }
    // Kiểm tra giá bán từ biểu mẫu rồi chuẩn hóa về đơn vị VNĐ.
    private static decimal Price(JsonElement input)
    {
        var value = Clean(input);
        if (value.Length == 0) throw new ApiException("Vui lòng nhập giá bán.");
        if (!decimal.TryParse(value,NumberStyles.Float,CultureInfo.InvariantCulture,out var amount))
            throw new ApiException("Giá bán phải là số hợp lệ.");
        return SanPham.ChuanHoaGia(amount);
    }
    // Kiểm tra mã nhóm được chọn, gồm trường bỏ trống và giá trị không hợp lệ.
    private static int ClassificationId(JsonElement body,string key,string label)
    {
        var value = body.Text(key);
        if (value.Length == 0) throw new ApiException($"Vui lòng chọn {label}.");
        return (int)Integer(value,1,100000,$"Mã {label} không hợp lệ.");
    }

    // Chuẩn hóa thông tin gửi lên và giữ giá trị cũ ở các trường không được gửi khi sửa.
    private static void ApplyProductInfo(SanPham product,JsonElement body,bool creating)
    {
        var code = creating || body.TryGetProperty("code",out _) ? RequiredText(body,"code","mã sản phẩm",50) : product.MaSanPham;
        var name = creating || body.TryGetProperty("name",out _) ? RequiredText(body,"name","tên sản phẩm",250) : product.TenSanPham;
        var price = creating || body.TryGetProperty("price",out _) ? Price(body.Field("price")) : product.GiaBan;
        var category = creating || body.TryGetProperty("categoryId",out _) ? ClassificationId(body,"categoryId","danh mục") : product.DanhMucID;
        var brand = creating || body.TryGetProperty("brandId",out _) ? ClassificationId(body,"brandId","thương hiệu") : product.ThuongHieuID;
        var description = creating || body.TryGetProperty("description",out _) ? body.Text("description",8000) : product.MoTa;
        product.CapNhatThongTin(code,name,description,price,category,brand);
    }
    // Dịch lỗi duy nhất và khóa ngoại thành phản hồi rõ theo từng trường.
    private static async Task<object> ProductWrite(Func<Task<object>> write)
    {
        try { return await write(); }
        catch (MySqlException e) when (e.Number == 1062 && e.Message.Contains("MaSanPham")) {
            throw new ApiException("Mã sản phẩm đã tồn tại.",409);
        }
        catch (MySqlException e) when (e.Number == 1452 && e.Message.Contains("DanhMucID")) {
            throw new ApiException("Danh mục đã chọn không tồn tại.");
        }
        catch (MySqlException e) when (e.Number == 1452 && e.Message.Contains("ThuongHieuID")) {
            throw new ApiException("Thương hiệu đã chọn không tồn tại.");
        }
    }

    // Kiểm tra sản phẩm đã ẩn và hết tồn, xóa dữ liệu trong giao dịch rồi dọn ảnh.
    public async Task<object> DeleteProduct(long id,long actor,CancellationToken token)
    {
        var urls = await sql.Transaction(async db => {
            var hidden = await db.Value<int?>(Q.LockHiddenProduct,id);
            if (hidden is null) throw new ApiException("Không tìm thấy sản phẩm.",404);
            if (await SanPham.DaPhatSinhDonHang(db,id))
                throw new ApiException("Sản phẩm đã phát sinh đơn hàng. Chỉ có thể ẩn hoặc ngừng kinh doanh.",409);
            if (hidden == 0) throw new ApiException("Hãy ẩn sản phẩm trước khi xóa.",409);
            var stock = await db.Rows(Q.ProductStock,id);
            if (stock.Any(k=>(int)k.SoLuongTon != 0 || (int)k.SoLuongDaPhanBo != 0))
                throw new ApiException("Sản phẩm còn tồn kho hoặc đang giữ hàng.",409);
            var saved = (await db.Rows(Q.ProductImages,id)).Select(x=>(string)x.url).ToList();
            await db.Execute(Q.DeleteImages,id);
            await db.Execute(Q.DeleteStock,id);
            await db.Execute(Q.DeleteVariants,id);
            await db.Execute(Q.DeleteProduct,id);
            await db.Audit(actor,"XOA_SAN_PHAM","SanPham",id,"Xóa sản phẩm ẩn");
            return saved;
        },token);
        foreach (var url in urls) images.RemoveProduct(url);
        return Ok;
    }
}
