using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using ShopGiay.Control;
using static ShopGiay.Infrastructure.ApiInput;

namespace ShopGiay.Boundary;

[ApiController]
[Route("api")]
public sealed class TaxonomyManagementController(TaxonomyControl taxonomy,SessionControl session) : ControllerBase
{
    // Trả các lựa chọn dùng chung trong biểu mẫu sau khi kiểm tra quyền quản lý.
    [HttpGet("manage/lookups")]
    public Task<object> Lookups(CancellationToken token)
    {
        session.Require("manager");
        return taxonomy.Lookups(token);
    }

    // Nhận yêu cầu tạo hoặc cập nhật danh mục, thương hiệu qua cùng luồng quản lý.
    [HttpPost("manage/{key:regex(^(categories|brands)$)}")]
    [HttpPut("manage/{key:regex(^(categories|brands)$)}/{id}")]
    public Task<object> SaveTaxonomy(string key,string? id,JsonElement body,CancellationToken token) =>
        taxonomy.SaveTaxonomy(key,id is null ? null : Id(id),session.Require("manager").Id,body,token);

    // Xác thực quản lý rồi chuyển yêu cầu xóa danh mục hoặc thương hiệu.
    [HttpDelete("manage/{key:regex(^(categories|brands)$)}/{id}")]
    public Task<object> Delete(string key,string id,CancellationToken token) =>
        taxonomy.DeleteTaxonomy(key,Id(id),session.Require("manager").Id,token);
}
