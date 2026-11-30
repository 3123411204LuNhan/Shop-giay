using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using ShopGiay.Control;
using static ShopGiay.Infrastructure.ApiInput;

namespace ShopGiay.Boundary;

[ApiController]
[Route("api")]
public sealed class VariantManagementController(VariantControl variants,SessionControl session) : ControllerBase
{
    // Xác thực quản lý rồi nhận size mới cho biến thể.
    [HttpPost("manage/sizes")]
    public Task<object> Size(JsonElement body,CancellationToken token)
    {
        session.Require("manager");
        return variants.Size(body,token);
    }

    // Xác thực quản lý rồi nhận màu mới cho biến thể.
    [HttpPost("manage/colors")]
    public Task<object> Color(JsonElement body,CancellationToken token)
    {
        session.Require("manager");
        return variants.Color(body,token);
    }

    // Xác thực quản lý rồi trả biến thể theo bộ lọc sản phẩm.
    [HttpGet("manage/variants")]
    public Task<List<dynamic>> Variants(string? productId,CancellationToken token)
    {
        session.Require("manager");
        return variants.Variants(productId,token);
    }

    // Lấy tài khoản quản lý trước khi chuyển dữ liệu biến thể mới cho Control.
    [HttpPost("manage/variants")]
    public Task<object> CreateVariant(JsonElement body,CancellationToken token) => variants.CreateVariant(session.Require("manager").Id,body,token);

    // Xác định biến thể và người quản lý rồi chuyển yêu cầu sửa cho Control.
    [HttpPut("manage/variants/{id}")]
    public Task<object> UpdateVariant(string id,JsonElement body,CancellationToken token) => variants.UpdateVariant(Id(id),session.Require("manager").Id,body,token);

    // Kiểm tra quyền quản lý rồi gửi mã biến thể cần xóa.
    [HttpDelete("manage/variants/{id}")]
    public Task<object> DeleteVariant(string id,CancellationToken token) => variants.DeleteVariant(Id(id),session.Require("manager").Id,token);
}
