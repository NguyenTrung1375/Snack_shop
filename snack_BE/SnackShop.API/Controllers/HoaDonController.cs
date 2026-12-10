using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SnackShop.Application.Common;
using SnackShop.Application.DTOs.HoaDon;
using SnackShop.Application.Interfaces;

namespace SnackShop.API.Controllers;

[ApiController]
[Route("api/hoa-don")]
[Route("hoa-don")]
public class HoaDonController : ControllerBase
{
    private readonly IHoaDonService _hoaDonService;
    private readonly IDonHangService _donHangService;
    private readonly ICurrentUser _currentUser;

    public HoaDonController(IHoaDonService hoaDonService, IDonHangService donHangService, ICurrentUser currentUser)
    {
        _donHangService = donHangService;
        _hoaDonService = hoaDonService;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Lấy danh sách hóa đơn có phân trang và tìm kiếm (Admin, Quản lý, Nhân viên)
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "admin,quan_ly,nhan_vien")]
    [ProducesResponseType(typeof(PagedResult<HoaDonDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] HoaDonFilterRequest request, CancellationToken cancellationToken)
    {
        var result = await _hoaDonService.GetAllHoaDonAsync(request, cancellationToken);
        return Ok(result);
    }

    /// <summary>
    /// Danh sách nhân viên để lọc hóa đơn (Admin, Quản lý, Nhân viên)
    /// </summary>
    [HttpGet("nhan-vien")]
    [Authorize(Roles = "admin,quan_ly,nhan_vien")]
    [ProducesResponseType(typeof(List<NhanVienHoaDonOptionDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetNhanVienOptions(CancellationToken cancellationToken)
    {
        var result = await _hoaDonService.GetHoaDonNhanVienOptionsAsync(cancellationToken);
        return Ok(result);
    }

    /// <summary>
    /// Xuất danh sách hóa đơn theo bộ lọc ra Excel (Admin, Quản lý, Nhân viên)
    /// </summary>
    [HttpGet("xuat-excel")]
    [Authorize(Roles = "admin,quan_ly,nhan_vien")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportExcel([FromQuery] HoaDonFilterRequest request, CancellationToken cancellationToken)
    {
        var bytes = await _hoaDonService.ExportHoaDonExcelAsync(request, cancellationToken);
        var fileName = $"DanhSach_HoaDon_{DateTime.UtcNow.AddHours(7):yyyyMMdd_HHmmss}.xlsx";
        return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName);
    }

    /// <summary>
    /// Xem thông tin hóa đơn theo mã hóa đơn, số hóa đơn hoặc mã đơn hàng (Admin, Quản lý, NV, Khách hàng)
    /// </summary>
    [HttpGet("{query}")]
    [Authorize]
    [ProducesResponseType(typeof(HoaDonDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetByQuery(string query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.Id;
        var role = _currentUser.Role;
        var result = await _hoaDonService.TraCuuHoaDonAsync(query, userId, role, cancellationToken);
        return Ok(result);
    }

    /// <summary>
    /// Xem thông tin hóa đơn theo mã đơn hàng
    /// </summary>
    [HttpGet("don-hang/{donHangId}")]
    [Authorize]
    [ProducesResponseType(typeof(HoaDonDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetByDonHangId(string donHangId, CancellationToken cancellationToken)
    {
        var userId = _currentUser.Id;
        var role = _currentUser.Role;
        var result = await _hoaDonService.TraCuuHoaDonAsync(donHangId, userId, role, cancellationToken);
        return Ok(result);
    }

    /// <summary>
    /// Xuất hóa đơn cho đơn hàng (Admin, Nhân viên)
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "admin,quan_ly,nhan_vien")]
    [ProducesResponseType(typeof(HoaDonDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> XuatHoaDon([FromBody] XuatHoaDonRequest request, CancellationToken cancellationToken)
    {
        if (!request.MaDonHang.HasValue)
        {
            throw new AppException("Mã đơn hàng không được để trống.", StatusCodes.Status400BadRequest);
        }

        var userId = _currentUser.Id;
        var result = await _donHangService.XuatHoaDonAsync(request.MaDonHang.Value, userId, cancellationToken);
        return Ok(result);
    }
}
