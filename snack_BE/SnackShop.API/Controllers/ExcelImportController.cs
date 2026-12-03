using ClosedXML.Excel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SnackShop.Application.Services;

namespace SnackShop.API.Controllers;

[ApiController]
[Route("api/nhap-excel/{kind}")]
[Authorize(Roles = "admin,quan_ly")]
public class ExcelImportController(ExcelImportService service) : ControllerBase
{
    [HttpGet("mau")]
    public IActionResult Template(string kind)
    {
        var columns = ExcelImportService.Columns(kind);
        using var workbook = new XLWorkbook();
        var sheet = workbook.AddWorksheet("DanhSach");
        for (int i = 0; i < columns.Length; i++) sheet.Cell(1, i + 1).Value = columns[i];
        sheet.Columns().AdjustToContents();
        using var buffer = new MemoryStream();
        workbook.SaveAs(buffer);
        return File(buffer.ToArray(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"{kind}.xlsx");
    }

    [HttpPost("xem-truoc")]
    [RequestSizeLimit(5_000_000)]
    public async Task<IActionResult> Preview(string kind, IFormFile file, CancellationToken ct)
    {
        if (kind == "customers" && !User.IsInRole("admin")) return Forbid();
        using var stream = file.OpenReadStream();
        try { return Ok(await service.PreviewAsync(kind, stream, ct)); }
        catch (InvalidDataException) { return BadRequest(new { message = "File Excel không hợp lệ." }); }
    }

    [HttpPost("xac-nhan/{token:guid}")]
    public async Task<IActionResult> Confirm(string kind, Guid token, CancellationToken ct)
    {
        if (kind == "customers" && !User.IsInRole("admin")) return Forbid();
        return Ok(new { count = await service.ConfirmAsync(kind, token, ct) });
    }
}
