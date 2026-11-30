using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using ShopGiay.Control;
using ShopGiay.Infrastructure;
using static ShopGiay.Infrastructure.ApiInput;

namespace ShopGiay.Boundary;

[ApiController]
[Route("api")]
public sealed class ProductManagementController(ProductControl products,SessionControl session,ImageStore images) : ControllerBase
{
    // Đọc ảnh sản phẩm theo tên tệp mà ImageStore cho phép.
    [HttpGet("product-images/{name}")]
    public IActionResult Image(string name)
    {
        var file = images.Locate("products",name);
        return PhysicalFile(file.Path,file.ContentType);
    }

    // lấy danh sách sản phẩm.
    [HttpGet("manage/products")]
    public Task<List<dynamic>> Products(CancellationToken token)
    {
        session.Require("manager");
        return products.Products(token);
    }

    // yêu cầu thêm sản phẩm mới.
    [HttpPost("manage/products")]
    [RequestSizeLimit(5 * 1024 * 1024 + 64 * 1024)]
    public async Task<object> Create(CancellationToken token)
    {
        var user = session.Require("manager");
        var (body,image) = await ImageStore.Read(Request,token);
        return await products.CreateProduct(user.Id,body,image,token);
    }

    // gửi yêu cầu cập nhật thông tin sản phẩm.
    [HttpPut("manage/products/{id}")]
    [RequestSizeLimit(5 * 1024 * 1024 + 64 * 1024)]
    public async Task<object> Update(string id,CancellationToken token)
    {
        var user = session.Require("manager");
        var (body,image) = await ImageStore.Read(Request,token);
        return await products.UpdateProduct(Id(id),user.Id,body,image,token);
    }

    // gỬi yêu cầu thay đổi trạng thái kinh doanh sản phẩm.
    [HttpPut("manage/products/{id}/status")]
    public Task<object> ChangeStatus(string id,JsonElement body,CancellationToken token) =>
        products.ChangeProductStatus(Id(id),session.Require("manager").Id,body.Required("status","trạng thái sản phẩm"),token);

    // gửi yêu cầu xóa sản phẩm.
    [HttpDelete("manage/products/{id}")]
    public Task<object> Delete(string id,CancellationToken token) => products.DeleteProduct(Id(id),session.Require("manager").Id,token);
}
