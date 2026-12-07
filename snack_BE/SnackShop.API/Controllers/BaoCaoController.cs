using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SnackShop.Application.Interfaces;

namespace SnackShop.API.Controllers;

[ApiController]
[Route("api/bao-cao")]
[Route("bao-cao")]
[Authorize(Roles = "admin,quan_ly")]
public class BaoCaoController : ControllerBase
{
    private readonly IBaoCaoService _baoCaoService;

    public BaoCaoController(IBaoCaoService baoCaoService)
    {
        _baoCaoService = baoCaoService;
    }

    [HttpGet("tong-quan-dieu-hanh")]
    public async Task<IActionResult> GetTongQuanDieuHanh(CancellationToken cancellationToken)
    {
        return Ok(await _baoCaoService.GetTongQuanDieuHanhAsync(cancellationToken));
    }

    /// <summary>Doanh thu theo tháng (lọc theo năm tùy chọn)</summary>
    [HttpGet("doanh-thu-theo-thang")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDoanhThuTheoThang(
        [FromQuery] int? nam = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _baoCaoService.GetDoanhThuTheoThangAsync(nam, cancellationToken);
        return Ok(result);
    }

    /// <summary>Thống kê Thu - Chi - Lợi nhuận và Tổng đơn theo tháng/khoảng ngày</summary>
    [HttpGet("thu-chi-theo-thang")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetThuChiTheoThang(
        [FromQuery] int? nam = null,
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _baoCaoService.GetThuChiTheoThangAsync(nam, tuNgay, denNgay, cancellationToken);
        return Ok(result);
    }

    /// <summary>Sản phẩm bán chạy nhất (phân trang & lọc theo ngày)</summary>
    [HttpGet("san-pham-ban-chay")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSanPhamBanChay(
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _baoCaoService.GetSanPhamBanChayAsync(tuNgay, denNgay, page, pageSize, cancellationToken);
        return Ok(result);
    }

    /// <summary>Top khách hàng chi tiêu nhiều nhất theo khoảng thời gian</summary>
    [HttpGet("top-khach-hang")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTopKhachHang(
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        [FromQuery] int top = 10,
        CancellationToken cancellationToken = default)
    {
        var result = await _baoCaoService.GetTopKhachHangAsync(tuNgay, denNgay, top, cancellationToken);
        return Ok(result);
    }

    /// <summary>a) Thống kê tổng tiền Hóa đơn từ ngày A đến ngày B</summary>
    [HttpGet("theo-khoang-ngay")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetThongKeTheoKhoangNgay(
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        CancellationToken cancellationToken = default)
    {
        var start = tuNgay ?? new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1);
        var end = denNgay ?? DateTime.UtcNow;
        var result = await _baoCaoService.GetThongKeTheoKhoangNgayAsync(start, end, cancellationToken);
        return Ok(result);
    }

    /// <summary>b) Thống kê Thu - Chi - Lợi nhuận theo Quý và Năm (có thể lọc theo khoảng ngày)</summary>
    [HttpGet("thu-chi-loi-nhuan-theo-quy")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetThuChiLoiNhuanTheoQuy(
        [FromQuery] int? nam = null,
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        CancellationToken cancellationToken = default)
    {
        var targetYear = nam ?? tuNgay?.Year ?? DateTime.UtcNow.Year;
        var result = await _baoCaoService.GetThuChiLoiNhuanTheoQuyAsync(targetYear, tuNgay, denNgay, cancellationToken);
        return Ok(result);
    }

    /// <summary>c1) Thống kê tổng tiền HĐ theo Nhân viên và Năm</summary>
    [HttpGet("doanh-thu-theo-nhan-vien")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDoanhThuTheoNhanVien(
        [FromQuery] List<int>? danhSachNam = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _baoCaoService.GetDoanhThuTheoNhanVienAsync(danhSachNam, cancellationToken);
        return Ok(result);
    }

    /// <summary>Thống kê tổng tiền Hóa đơn của Nhân viên theo Quý và Năm (có thể lọc theo khoảng ngày)</summary>
    [HttpGet("doanh-thu-nhan-vien-quy")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDoanhThuNhanVienTheoQuy(
        [FromQuery] int? nam = null,
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        CancellationToken cancellationToken = default)
    {
        var targetYear = nam ?? tuNgay?.Year ?? DateTime.UtcNow.Year;
        var result = await _baoCaoService.GetDoanhThuNhanVienTheoQuyAsync(targetYear, tuNgay, denNgay, cancellationToken);
        return Ok(result);
    }

    /// <summary>c2) Thống kê tổng tiền HĐ theo Khách hàng và Năm</summary>
    [HttpGet("doanh-thu-theo-khach-hang")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDoanhThuTheoKhachHang(
        [FromQuery] List<int>? danhSachNam = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _baoCaoService.GetDoanhThuTheoKhachHangAsync(danhSachNam, cancellationToken);
        return Ok(result);
    }

    /// <summary>d) Thống kê tổng tiền HĐ theo Sản phẩm & Quý - năm</summary>
    [HttpGet("doanh-thu-theo-san-pham-quy")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDoanhThuSanPhamTheoQuy(
        [FromQuery] int? nam = null,
        CancellationToken cancellationToken = default)
    {
        var targetYear = nam ?? DateTime.UtcNow.Year;
        var result = await _baoCaoService.GetDoanhThuSanPhamTheoQuyAsync(targetYear, cancellationToken);
        return Ok(result);
    }

    /// <summary>Phân tích doanh thu theo kỳ (Sản phẩm / Nhân viên / Khách hàng × Quý / Tháng)</summary>
    [HttpGet("phan-tich-theo-ky")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPhanTichTheoKy(
        [FromQuery] int? nam = null,
        [FromQuery] string? xemTheo = null,
        [FromQuery] string? kyBaoCao = null,
        [FromQuery] string? hienThi = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _baoCaoService.GetPhanTichTheoKyAsync(nam, xemTheo, kyBaoCao, hienThi, cancellationToken);
        return Ok(result);
    }

    /// <summary>Xuất báo cáo thống kê ra file Excel (.xlsx)</summary>
    [HttpGet("xuat-excel")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportExcel(
        [FromQuery] string? loaiBaoCao = null,
        [FromQuery] int? nam = null,
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        [FromQuery] string? xemTheo = null,
        [FromQuery] string? kyBaoCao = null,
        [FromQuery] string? hienThi = null,
        CancellationToken cancellationToken = default)
    {
        var bytes = await _baoCaoService.ExportExcelAsync(loaiBaoCao, nam, tuNgay, denNgay, xemTheo, kyBaoCao, hienThi, cancellationToken);
        var prefix = string.IsNullOrEmpty(loaiBaoCao) ? "TongHop" : loaiBaoCao;
        var fileName = $"BaoCao_{prefix}_{DateTime.Now:yyyyMMdd_HHmmss}.xlsx";
        return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName);
    }

    /// <summary>Xuất báo cáo thống kê ra file PDF (.pdf)</summary>
    [HttpGet("xuat-pdf")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportPdf(
        [FromQuery] string? loaiBaoCao = null,
        [FromQuery] int? nam = null,
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        [FromQuery] string? xemTheo = null,
        [FromQuery] string? kyBaoCao = null,
        [FromQuery] string? hienThi = null,
        CancellationToken cancellationToken = default)
    {
        var bytes = await _baoCaoService.ExportPdfAsync(loaiBaoCao, nam, tuNgay, denNgay, xemTheo, kyBaoCao, hienThi, cancellationToken);
        var prefix = string.IsNullOrEmpty(loaiBaoCao) ? "TongHop" : loaiBaoCao;
        var fileName = $"BaoCao_{prefix}_{DateTime.Now:yyyyMMdd_HHmmss}.pdf";
        return File(bytes, "application/pdf", fileName);
    }
}
