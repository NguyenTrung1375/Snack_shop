using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SnackShop.Application.DTOs.DanhGia;
using SnackShop.Application.DTOs.SanPham;
using SnackShop.Application.Interfaces;

namespace SnackShop.API.Controllers;

[ApiController]
[Route("api/danh-gia")]
[Route("danh-gia")]
public class DanhGiaController : ApiControllerBase
{
    private readonly IDanhGiaService _danhGiaService;

    public DanhGiaController(IDanhGiaService danhGiaService)
    {
        _danhGiaService = danhGiaService;
    }

    /// <summary>Lấy danh sách đánh giá thực tế từ database cho trang chủ (ưu tiên mới nhất)</summary>
    [HttpGet("noi-bat")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(List<DanhGiaSanPhamDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDanhGiaNoiBat(
        [FromQuery] int limit = 12,
        [FromQuery] string? sapXep = "moi_nhat",
        CancellationToken cancellationToken = default)
    {
        var result = await _danhGiaService.GetDanhGiaNoiBatAsync(limit, sapXep, cancellationToken);
        return Ok(result);
    }

    /// <summary>Đánh giá sản phẩm (sau khi đơn đã giao)</summary>
    [HttpPost]
    [Authorize(Roles = "khach_hang")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> TaoDanhGia([FromBody] TaoDanhGiaRequest req, CancellationToken cancellationToken)
    {
        var khachHangId = GetCurrentUserId();
        var result = await _danhGiaService.TaoDanhGiaAsync(khachHangId, req, cancellationToken);
        return CreatedAtAction(nameof(TaoDanhGia), result);
    }
}
