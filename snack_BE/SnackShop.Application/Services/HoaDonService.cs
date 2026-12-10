using AutoMapper;
using ClosedXML.Excel;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SnackShop.Application.Common;
using SnackShop.Application.DTOs.HoaDon;
using SnackShop.Application.Interfaces;
using SnackShop.Domain.Entities;
using SnackShop.Domain.Enums;

using static SnackShop.Application.Services.OrderInvoiceFormatting;

namespace SnackShop.Application.Services;

public class HoaDonService : IHoaDonService
{
    private readonly IAppDbContext _db;
    private readonly IMapper _mapper;

    public HoaDonService(IAppDbContext db, IMapper mapper)
    {
        _db = db;
        _mapper = mapper;
    }

    public async Task<PagedResult<HoaDonDto>> GetAllHoaDonAsync(HoaDonFilterRequest req, CancellationToken cancellationToken = default)
    {
        var baseQuery = BuildFilteredHoaDonQuery(req);

        var total = await baseQuery.CountAsync(cancellationToken);
        var tongTienSauLoc = await baseQuery.SumAsync(h => (decimal?)h.TongTien, cancellationToken) ?? 0m;

        var page = req.Page > 0 ? req.Page : 1;
        var pageSize = req.PageSize > 0 ? req.PageSize : 20;

        var pagedIds = await ApplyHoaDonSort(baseQuery, req.SortBy)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(h => h.MaHoaDon)
            .ToListAsync(cancellationToken);

        List<HoaDonDto> dtos;
        if (pagedIds.Count == 0)
        {
            dtos = new List<HoaDonDto>();
        }
        else
        {
            var items = await QueryHoaDonWithDetails()
                .Where(h => pagedIds.Contains(h.MaHoaDon))
                .ToListAsync(cancellationToken);

            var byId = items.ToDictionary(x => x.MaHoaDon);
            var orderedItems = pagedIds.Where(byId.ContainsKey).Select(id => byId[id]).ToList();
            dtos = _mapper.Map<List<HoaDonDto>>(orderedItems);
        }

        return new PagedResult<HoaDonDto>
        {
            Items = dtos,
            TotalCount = total,
            Page = page,
            PageSize = pageSize,
            TongTienSauLoc = tongTienSauLoc
        };
    }

    public async Task<List<NhanVienHoaDonOptionDto>> GetHoaDonNhanVienOptionsAsync(CancellationToken cancellationToken = default)
    {
        var employees = await _db.NhanViens
            .AsNoTracking()
            .Include(nv => nv.NguoiDung)
            .OrderBy(nv => nv.NguoiDung.Ten)
            .ThenBy(nv => nv.NguoiDung.HoLot)
            .Select(nv => new
            {
                nv.MaNguoiDung,
                nv.NguoiDung.HoLot,
                nv.NguoiDung.Ten
            })
            .ToListAsync(cancellationToken);

        return employees
            .Select(nv => new NhanVienHoaDonOptionDto
            {
                MaNhanVien = nv.MaNguoiDung.ToString(),
                TenNhanVien = $"{nv.HoLot} {nv.Ten}".Trim()
            })
            .ToList();
    }

    public async Task<byte[]> ExportHoaDonExcelAsync(HoaDonFilterRequest req, CancellationToken cancellationToken = default)
    {
        var invoices = await ApplyHoaDonSort(BuildFilteredHoaDonQuery(req), req.SortBy)
            .Select(h => new
            {
                h.SoHoaDon,
                MaCodeDonHang = h.DonHang.MaCode,
                h.NgayXuatHoaDon,
                KhHoLot = h.DonHang.KhachHang != null && h.DonHang.KhachHang.NguoiDung != null
                    ? h.DonHang.KhachHang.NguoiDung.HoLot
                    : null,
                KhTen = h.DonHang.KhachHang != null && h.DonHang.KhachHang.NguoiDung != null
                    ? h.DonHang.KhachHang.NguoiDung.Ten
                    : null,
                TenNguoiNhan = h.DonHang.TenNguoiNhan,
                SdtKhachHang = h.DonHang.SdtNguoiNhan,
                NvHoLot = h.NhanVien != null && h.NhanVien.NguoiDung != null
                    ? h.NhanVien.NguoiDung.HoLot
                    : null,
                NvTen = h.NhanVien != null && h.NhanVien.NguoiDung != null
                    ? h.NhanVien.NguoiDung.Ten
                    : null,
                h.DonHang.PhuongThucThanhToan,
                h.TongTien
            })
            .ToListAsync(cancellationToken);

        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("DanhSachHoaDon");

        const int colSpan = 9;
        ws.Cell(1, 1).Value = "SNACKSHOP - DANH SÁCH HÓA ĐƠN THEO BỘ LỌC";
        ws.Range(1, 1, 1, colSpan).Merge();
        ws.Cell(1, 1).Style.Font.Bold = true;
        ws.Cell(1, 1).Style.Font.FontSize = 14;
        ws.Cell(1, 1).Style.Font.FontColor = XLColor.FromHtml("#EA580C");

        var search = (req.Search ?? req.Keyword)?.Trim();
        var filterNotes = new List<string> { $"Ngày xuất tệp: {DateTime.UtcNow.AddHours(7):dd/MM/yyyy HH:mm}" };
        if (!string.IsNullOrWhiteSpace(search)) filterNotes.Add($"Từ khóa: {search}");
        if (!string.IsNullOrWhiteSpace(req.MaNhanVien)) filterNotes.Add($"Nhân viên: {req.MaNhanVien}");
        if (req.TuNgay.HasValue || req.DenNgay.HasValue)
        {
            filterNotes.Add($"Ngày xuất HĐ: {(req.TuNgay.HasValue ? ToVnDate(req.TuNgay.Value).ToString("dd/MM/yyyy") : "...")} - {(req.DenNgay.HasValue ? ToVnDate(req.DenNgay.Value).ToString("dd/MM/yyyy") : "...")}");
        }
        ws.Cell(2, 1).Value = string.Join(" | ", filterNotes);
        ws.Range(2, 1, 2, colSpan).Merge();
        ws.Cell(2, 1).Style.Font.Italic = true;
        ws.Cell(2, 1).Style.Font.FontColor = XLColor.FromHtml("#64748B");

        ws.Cell(3, 1).Value = $"Tổng số hóa đơn: {invoices.Count} | Tổng tiền hóa đơn: {invoices.Sum(x => x.TongTien):N0} ₫";
        ws.Range(3, 1, 3, colSpan).Merge();
        ws.Cell(3, 1).Style.Font.Bold = true;

        var headers = new[]
        {
            "STT", "Số hóa đơn", "Mã đơn hàng", "Ngày xuất HĐ", "Khách hàng",
            "Số điện thoại", "Nhân viên xuất", "Phương thức TT", "Tổng tiền hóa đơn"
        };
        for (int i = 0; i < headers.Length; i++)
        {
            var cell = ws.Cell(5, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.Bold = true;
            cell.Style.Font.FontColor = XLColor.White;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#EA580C");
            cell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        }

        int row = 6;
        for (int i = 0; i < invoices.Count; i++)
        {
            var inv = invoices[i];
            var tenKh = $"{inv.KhHoLot} {inv.KhTen}".Trim();
            if (string.IsNullOrWhiteSpace(tenKh)) tenKh = inv.TenNguoiNhan;
            var tenNv = $"{inv.NvHoLot} {inv.NvTen}".Trim();
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = inv.SoHoaDon;
            ws.Cell(row, 3).Value = inv.MaCodeDonHang;
            ws.Cell(row, 4).Value = FormatStoredUtcToVnString(inv.NgayXuatHoaDon);
            ws.Cell(row, 5).Value = string.IsNullOrWhiteSpace(tenKh) ? "Khách vãng lai" : tenKh;
            ws.Cell(row, 6).Value = inv.SdtKhachHang;
            ws.Cell(row, 7).Value = string.IsNullOrWhiteSpace(tenNv) ? "Chưa ghi nhận nhân viên" : tenNv;
            ws.Cell(row, 8).Value = FormatPaymentMethodLabel(inv.PhuongThucThanhToan);
            ws.Cell(row, 9).Value = (double)inv.TongTien;

            ws.Cell(row, 9).Style.NumberFormat.Format = "#,##0 \"₫\"";
            ws.Cell(row, 9).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            for (int c = 1; c <= colSpan; c++)
            {
                ws.Cell(row, c).Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
                ws.Cell(row, c).Style.Border.OutsideBorderColor = XLColor.FromHtml("#CBD5E1");
            }
            row++;
        }

        ws.Cell(row, 1).Value = $"TỔNG CỘNG ({invoices.Count} hóa đơn)";
        ws.Range(row, 1, row, 8).Merge();
        ws.Cell(row, 9).Value = (double)invoices.Sum(x => x.TongTien);
        for (int c = 1; c <= colSpan; c++)
        {
            var cell = ws.Cell(row, c);
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#FFEDD5");
            cell.Style.Font.FontColor = XLColor.FromHtml("#9A3412");
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            if (c == 9)
            {
                cell.Style.NumberFormat.Format = "#,##0 \"₫\"";
                cell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            }
        }

        ws.Columns().AdjustToContents();
        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        return ms.ToArray();
    }

    public async Task<HoaDonDto> TraCuuHoaDonAsync(string query, Guid? currentUserId, string? currentUserRole, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(query))
        {
            throw new AppException("Vui lòng cung cấp mã hóa đơn hoặc mã đơn hàng để tra cứu.", StatusCodes.Status400BadRequest);
        }

        var trimmed = query.Trim();
        var isGuid = Guid.TryParse(trimmed, out var guidValue);

        var hoaDon = await QueryHoaDonWithDetails()
            .FirstOrDefaultAsync(h =>
                (isGuid && (h.MaHoaDon == guidValue || h.MaDonHang == guidValue)) ||
                h.SoHoaDon == trimmed ||
                h.DonHang.MaCode == trimmed, cancellationToken);

        if (hoaDon == null)
        {
            throw new AppException($"Không tìm thấy hóa đơn khớp với '{query}'.", StatusCodes.Status404NotFound);
        }

        if (currentUserRole == "khach_hang" && currentUserId.HasValue && hoaDon.DonHang.MaKhachHang != currentUserId.Value)
        {
            throw new AppException("Bạn không có quyền xem hóa đơn này.", StatusCodes.Status403Forbidden);
        }

        return _mapper.Map<HoaDonDto>(hoaDon);
    }

    public async Task<HoaDonDto> GetHoaDonByIdAsync(Guid hoaDonOrDonHangId, Guid? currentUserId, string? currentUserRole, CancellationToken cancellationToken = default)
    {
        return await TraCuuHoaDonAsync(hoaDonOrDonHangId.ToString(), currentUserId, currentUserRole, cancellationToken);
    }

    private IQueryable<HoaDon> QueryHoaDonWithDetails() =>
        _db.HoaDons
            .AsNoTracking()
            .Include(h => h.NhanVien).ThenInclude(nv => nv!.NguoiDung)
            .Include(h => h.DonHang).ThenInclude(d => d.KhachHang).ThenInclude(k => k.NguoiDung)
            .Include(h => h.DonHang).ThenInclude(d => d.ChiTietDonHangs).ThenInclude(ct => ct.SanPham);

    private IQueryable<HoaDon> BuildFilteredHoaDonQuery(HoaDonFilterRequest req)
    {
        var query = _db.HoaDons.AsNoTracking();

        var search = (req.Search ?? req.Keyword)?.Trim();
        if (!string.IsNullOrWhiteSpace(search))
        {
            query = query.Where(h =>
                h.SoHoaDon.Contains(search) ||
                h.DonHang.MaCode.Contains(search) ||
                h.DonHang.TenNguoiNhan.Contains(search) ||
                h.DonHang.SdtNguoiNhan.Contains(search) ||
                (h.DonHang.KhachHang != null && h.DonHang.KhachHang.NguoiDung != null &&
                 ((h.DonHang.KhachHang.NguoiDung.HoLot + " " + h.DonHang.KhachHang.NguoiDung.Ten).Contains(search) ||
                  (h.DonHang.KhachHang.NguoiDung.SoDienThoai != null && h.DonHang.KhachHang.NguoiDung.SoDienThoai.Contains(search)))));
        }

        if (!string.IsNullOrWhiteSpace(req.MaNhanVien))
        {
            var nvFilter = req.MaNhanVien.Trim();
            if (nvFilter.Equals("unassigned", StringComparison.OrdinalIgnoreCase) ||
                nvFilter.Equals("chua_ghi_nhan", StringComparison.OrdinalIgnoreCase) ||
                nvFilter.Equals("null", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(h => h.MaNhanVien == null);
            }
            else if (Guid.TryParse(nvFilter, out var nvGuid))
            {
                query = query.Where(h => h.MaNhanVien == nvGuid);
            }
        }

        if (req.TuNgay.HasValue)
        {
            var startUtc = ToUtcStartOfVnDay(req.TuNgay.Value);
            query = query.Where(h => h.NgayXuatHoaDon >= startUtc);
        }

        if (req.DenNgay.HasValue)
        {
            var endUtc = ToUtcExclusiveEndOfVnDay(req.DenNgay.Value);
            query = query.Where(h => h.NgayXuatHoaDon < endUtc);
        }

        return query;
    }

    private static IQueryable<HoaDon> ApplyHoaDonSort(IQueryable<HoaDon> query, string? sortBy)
    {
        var normalized = (sortBy ?? "ngay_xuat_desc").Trim().ToLowerInvariant();
        return normalized switch
        {
            "ngay_xuat_asc" => query.OrderBy(h => h.NgayXuatHoaDon).ThenBy(h => h.MaHoaDon),
            "tong_tien_desc" => query.OrderByDescending(h => h.TongTien).ThenByDescending(h => h.NgayXuatHoaDon).ThenBy(h => h.MaHoaDon),
            "tong_tien_asc" => query.OrderBy(h => h.TongTien).ThenByDescending(h => h.NgayXuatHoaDon).ThenBy(h => h.MaHoaDon),
            _ => query.OrderByDescending(h => h.NgayXuatHoaDon).ThenBy(h => h.MaHoaDon),
        };
    }
}
