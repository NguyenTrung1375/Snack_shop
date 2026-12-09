using AutoMapper;
using ClosedXML.Excel;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SnackShop.Application.Common;
using SnackShop.Application.DTOs.DonHang;
using SnackShop.Application.DTOs.HoaDon;
using SnackShop.Application.Interfaces;
using SnackShop.Domain.Entities;
using SnackShop.Domain.Enums;

namespace SnackShop.Application.Services;

public class DonHangService : IDonHangService
{
    private readonly IAppDbContext _db;
    private readonly IMapper _mapper;
    private readonly IKhuyenMaiService _khuyenMaiService;

    private static readonly Dictionary<TrangThaiDonHang, TrangThaiDonHang[]> Next = new()
    {
        [TrangThaiDonHang.ChoXacNhan] = new[] { TrangThaiDonHang.DaXacNhan, TrangThaiDonHang.DaHuy },
        [TrangThaiDonHang.DaXacNhan]  = new[] { TrangThaiDonHang.DangGiao,  TrangThaiDonHang.DaHuy },
        [TrangThaiDonHang.DangGiao]   = new[] { TrangThaiDonHang.DaGiao },
        [TrangThaiDonHang.DaGiao]     = Array.Empty<TrangThaiDonHang>(),
        [TrangThaiDonHang.DaHuy]      = Array.Empty<TrangThaiDonHang>(),
    };

    public DonHangService(IAppDbContext db, IMapper mapper, IKhuyenMaiService khuyenMaiService)
    {
        _db = db;
        _mapper = mapper;
        _khuyenMaiService = khuyenMaiService;
    }

    public async Task<TinhTamDonHangResponse> TinhTamAsync(Guid? khachHangId, TinhTamDonHangRequest req, CancellationToken cancellationToken = default)
    {
        var items = await ResolveOrderItemsAsync(khachHangId, req.ChiTiets, cancellationToken);
        var productDetails = await CalculateProductPricesAsync(items, cancellationToken);

        var (tienGiamGia, phiVanChuyen, appliedCtkmId, appliedTenKm, appliedVoucherCode) =
            await ResolveOrderDiscountAndShippingAsync(
                khachHangId,
                productDetails.TienHang,
                req.MaVoucher,
                req.MaCtkm,
                includePromoLabels: true,
                cancellationToken);

        var tongTienThanhToan = productDetails.TienHang + phiVanChuyen - tienGiamGia;

        return new TinhTamDonHangResponse
        {
            TienHangChuaGiam = productDetails.TienHangChuaGiam,
            TienGiamSanPham = productDetails.TienGiamSanPham,
            TienHang = productDetails.TienHang,
            TienGiamGia = tienGiamGia,
            PhiVanChuyen = phiVanChuyen,
            TongTienThanhToan = tongTienThanhToan,
            MaCtkm = appliedCtkmId,
            TenKm = appliedTenKm,
            MaVoucher = appliedVoucherCode,
            ChiTiets = productDetails.Items
        };
    }

    public async Task<DonHangDto> DatHangAsync(Guid khachHangId, DatHangRequest req, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(req.TenNguoiNhan))
            throw new AppException("Tên người nhận không được để trống.", StatusCodes.Status400BadRequest);
        if (string.IsNullOrWhiteSpace(req.SdtNguoiNhan))
            throw new AppException("Số điện thoại người nhận không được để trống.", StatusCodes.Status400BadRequest);
        if (string.IsNullOrWhiteSpace(req.DiaChiGiaoHang))
            throw new AppException("Địa chỉ giao hàng không được để trống.", StatusCodes.Status400BadRequest);

        var phuongThucThanhToan = ParsePhuongThucThanhToan(req.PhuongThucThanhToan);

        // Đảm bảo thông tin khách hàng tồn tại trong bảng khach_hang
        var khachHangExists = await _db.KhachHangs.AnyAsync(k => k.MaNguoiDung == khachHangId, cancellationToken);
        if (!khachHangExists)
        {
            var nguoiDungExists = await _db.NguoiDungs.AnyAsync(u => u.MaNguoiDung == khachHangId, cancellationToken);
            if (!nguoiDungExists)
            {
                throw new AppException("Không tìm thấy thông tin người dùng.", StatusCodes.Status404NotFound);
            }
            _db.KhachHangs.Add(new KhachHang { MaNguoiDung = khachHangId });
            await _db.SaveChangesAsync(cancellationToken);
        }

        var items = await ResolveOrderItemsAsync(khachHangId, req.ChiTiets, cancellationToken);
        var productDetails = await CalculateProductPricesAsync(items, cancellationToken);

        var (tienGiamGia, phiVanChuyen, appliedCtkmId, _, _) =
            await ResolveOrderDiscountAndShippingAsync(
                khachHangId,
                productDetails.TienHang,
                req.MaVoucher,
                req.MaCtkm,
                includePromoLabels: false,
                cancellationToken);

        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            // Thiết lập biến phiên cho trigger ghi lịch sử đơn hàng
            await _db.Database.ExecuteSqlInterpolatedAsync($"EXEC sys.sp_set_session_context @key=N'nguoi_thuc_hien', @value={khachHangId.ToString()};", cancellationToken);

            var donHang = new DonHang
            {
                MaDonHang = Guid.NewGuid(),
                MaCode = await GenerateDailyCodeAsync("DH", cancellationToken),
                MaKhachHang = khachHangId,
                MaCtkm = appliedCtkmId,
                TenNguoiNhan = req.TenNguoiNhan.Trim(),
                SdtNguoiNhan = req.SdtNguoiNhan.Trim(),
                DiaChiGiaoHang = req.DiaChiGiaoHang.Trim(),
                GhiChu = req.GhiChu?.Trim(),
                PhiVanChuyen = phiVanChuyen,
                TienHang = productDetails.TienHang,
                TienGiamGia = tienGiamGia,
                PhuongThucThanhToan = phuongThucThanhToan,
                TrangThaiThanhToan = TrangThaiThanhToan.ChuaThanhToan,
                TrangThaiDonHang = TrangThaiDonHang.ChoXacNhan,
                NgayTao = DateTime.UtcNow
            };

            _db.DonHangs.Add(donHang);
            await _db.SaveChangesAsync(cancellationToken);

            foreach (var item in productDetails.Items)
            {
                var ctdh = new ChiTietDonHang
                {
                    MaChiTietDonHang = Guid.NewGuid(),
                    MaDonHang = donHang.MaDonHang,
                    MaSanPham = item.MaSanPham,
                    SoLuong = item.SoLuong,
                    DonGia = item.DonGia
                };
                _db.ChiTietDonHangs.Add(ctdh);
            }
            await _db.SaveChangesAsync(cancellationToken);

            var orderedProductIds = items.Select(i => i.MaSanPham).ToList();
            var cartItemsToRemove = await _db.ChiTietGioHangs
                .Where(c => c.MaKhachHang == khachHangId && orderedProductIds.Contains(c.MaSanPham))
                .ToListAsync(cancellationToken);

            if (cartItemsToRemove.Count > 0)
            {
                _db.ChiTietGioHangs.RemoveRange(cartItemsToRemove);
                await _db.SaveChangesAsync(cancellationToken);
            }

            await tx.CommitAsync(cancellationToken);

            return await GetByIdInternalAsync(donHang.MaDonHang, cancellationToken);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<PagedResult<DonHangDto>> GetCuaToiAsync(Guid khachHangId, DonHangFilterRequest req, CancellationToken cancellationToken = default)
    {
        req.MaKhachHang = khachHangId;
        return await GetAllAsync(req, cancellationToken);
    }

    public async Task<DonHangDto> GetByIdAsync(Guid id, Guid? currentUserId, string? currentUserRole, CancellationToken cancellationToken = default)
    {
        var donHang = await QueryDonHangWithDetails()
            .FirstOrDefaultAsync(d => d.MaDonHang == id, cancellationToken);

        if (donHang == null)
        {
            throw new AppException("Không tìm thấy đơn hàng.", StatusCodes.Status404NotFound);
        }

        if (currentUserRole == "khach_hang" && currentUserId.HasValue && donHang.MaKhachHang != currentUserId.Value)
        {
            throw new AppException("Bạn không có quyền xem đơn hàng này.", StatusCodes.Status403Forbidden);
        }

        return _mapper.Map<DonHangDto>(donHang);
    }

    public async Task<PagedResult<DonHangDto>> GetAllAsync(DonHangFilterRequest req, CancellationToken cancellationToken = default)
    {
        var baseQuery = BuildFilteredDonHangQuery(req);

        var total = await baseQuery.CountAsync(cancellationToken);
        var tongTienSauLoc = await baseQuery.SumAsync(d => (decimal?)d.TongTienThanhToan, cancellationToken) ?? 0m;

        var page = req.Page > 0 ? req.Page : 1;
        var pageSize = req.PageSize > 0 ? req.PageSize : 20;

        var pagedIds = await ApplyDonHangSort(baseQuery, req.SortBy)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(d => d.MaDonHang)
            .ToListAsync(cancellationToken);

        List<DonHangDto> dtos;
        if (pagedIds.Count == 0)
        {
            dtos = new List<DonHangDto>();
        }
        else
        {
            var items = await QueryDonHangWithDetails()
                .Where(d => pagedIds.Contains(d.MaDonHang))
                .ToListAsync(cancellationToken);

            var byId = items.ToDictionary(x => x.MaDonHang);
            var orderedItems = pagedIds.Where(byId.ContainsKey).Select(id => byId[id]).ToList();
            dtos = _mapper.Map<List<DonHangDto>>(orderedItems);
        }

        return new PagedResult<DonHangDto>(dtos, total, page, pageSize)
        {
            TongTienSauLoc = tongTienSauLoc
        };
    }

    public async Task<DonHangDto> CapNhatTrangThaiAsync(Guid id, CapNhatTrangThaiDonHangRequest req, Guid currentUserId, CancellationToken cancellationToken = default)
    {
        var donHang = await _db.DonHangs.FirstOrDefaultAsync(d => d.MaDonHang == id, cancellationToken);
        if (donHang == null)
        {
            throw new AppException("Không tìm thấy đơn hàng.", StatusCodes.Status404NotFound);
        }

        var newStatus = ParseTrangThaiDonHang(req.TrangThaiDonHang);

        if (!Next.TryGetValue(donHang.TrangThaiDonHang, out var validNextStates) || !validNextStates.Contains(newStatus))
        {
            throw new AppException($"Không thể chuyển trạng thái đơn hàng từ '{donHang.TrangThaiDonHang.ToSnakeCase()}' sang '{newStatus.ToSnakeCase()}'.", StatusCodes.Status400BadRequest);
        }

        if (newStatus == TrangThaiDonHang.DaHuy)
            return await CancelOrderAsync(donHang, currentUserId, cancellationToken);

        if (newStatus == TrangThaiDonHang.DaGiao && donHang.PhuongThucThanhToan == PhuongThucThanhToan.Cod)
        {
            donHang.TrangThaiThanhToan = TrangThaiThanhToan.DaThanhToan;
        }

        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            await _db.Database.ExecuteSqlInterpolatedAsync($"EXEC sys.sp_set_session_context @key=N'nguoi_thuc_hien', @value={currentUserId.ToString()};", cancellationToken);
            donHang.TrangThaiDonHang = newStatus;

            if (newStatus == TrangThaiDonHang.DaGiao)
            {
                var existingInvoice = await _db.HoaDons.FirstOrDefaultAsync(h => h.MaDonHang == id, cancellationToken);
                if (existingInvoice == null)
                {
                    var hoaDon = await CreateHoaDonEntityAsync(id, donHang.TongTienThanhToan, currentUserId, cancellationToken);
                    _db.HoaDons.Add(hoaDon);
                }
            }

            await _db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetByIdInternalAsync(id, cancellationToken);
    }

    public async Task<DonHangDto> CapNhatThanhToanAsync(Guid id, CapNhatTrangThaiThanhToanRequest req, Guid currentUserId, CancellationToken cancellationToken = default)
    {
        var donHang = await _db.DonHangs.FirstOrDefaultAsync(d => d.MaDonHang == id, cancellationToken);
        if (donHang == null)
        {
            throw new AppException("Không tìm thấy đơn hàng.", StatusCodes.Status404NotFound);
        }

        var newStatus = ParseTrangThaiThanhToan(req.TrangThaiThanhToan);
        if (donHang.TrangThaiThanhToan != newStatus)
        {
            if (newStatus != TrangThaiThanhToan.DaThanhToan)
                throw new AppException("Chỉ có thể xác nhận thanh toán. Đơn đã thanh toán được hoàn tiền qua luồng hủy đơn.", StatusCodes.Status400BadRequest);

            var changed = await _db.DonHangs
                .Where(d => d.MaDonHang == id && d.TrangThaiDonHang != TrangThaiDonHang.DaHuy &&
                            d.TrangThaiThanhToan == TrangThaiThanhToan.ChuaThanhToan)
                .ExecuteUpdateAsync(set => set.SetProperty(d => d.TrangThaiThanhToan, newStatus), cancellationToken);
            if (changed == 0)
                throw new AppException("Trạng thái đơn không cho phép xác nhận thanh toán.", StatusCodes.Status409Conflict);
        }
        return await GetByIdInternalAsync(id, cancellationToken);
    }

    public async Task<DonHangDto> HuyDonAsync(Guid id, Guid currentUserId, string? currentUserRole, string? lyDo = null, CancellationToken cancellationToken = default)
    {
        var donHang = await _db.DonHangs.FirstOrDefaultAsync(d => d.MaDonHang == id, cancellationToken);
        if (donHang == null)
        {
            throw new AppException("Không tìm thấy đơn hàng.", StatusCodes.Status404NotFound);
        }

        if (currentUserRole == "khach_hang" && donHang.MaKhachHang != currentUserId)
        {
            throw new AppException("Bạn không có quyền thao tác trên đơn hàng này.", StatusCodes.Status403Forbidden);
        }

        return await CancelOrderAsync(donHang, currentUserId, cancellationToken);
    }

    private async Task<DonHangDto> CancelOrderAsync(DonHang donHang, Guid currentUserId, CancellationToken cancellationToken)
    {
        if (donHang.TrangThaiDonHang != TrangThaiDonHang.ChoXacNhan && donHang.TrangThaiDonHang != TrangThaiDonHang.DaXacNhan)
        {
            throw new AppException("Chỉ có thể hủy đơn hàng khi đang ở trạng thái 'Chờ xác nhận' hoặc 'Đã xác nhận'.", StatusCodes.Status400BadRequest);
        }

        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            await _db.Database.ExecuteSqlInterpolatedAsync($"EXEC sys.sp_set_session_context @key=N'nguoi_thuc_hien', @value={currentUserId.ToString()};", cancellationToken);
            donHang.TrangThaiDonHang = TrangThaiDonHang.DaHuy;

            if (donHang.TrangThaiThanhToan == TrangThaiThanhToan.DaThanhToan)
            {
                donHang.TrangThaiThanhToan = TrangThaiThanhToan.DaHoanTien;
            }

            await _db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetByIdInternalAsync(donHang.MaDonHang, cancellationToken);
    }

    public async Task<HoaDonDto> XuatHoaDonAsync(Guid donHangId, Guid? nhanVienId, CancellationToken cancellationToken = default)
    {
        var donHang = await _db.DonHangs
            .Include(d => d.ChiTietDonHangs)
            .FirstOrDefaultAsync(d => d.MaDonHang == donHangId, cancellationToken);

        if (donHang == null)
        {
            throw new AppException("Không tìm thấy đơn hàng.", StatusCodes.Status404NotFound);
        }

        var existingInvoice = await _db.HoaDons.FirstOrDefaultAsync(h => h.MaDonHang == donHangId, cancellationToken);
        if (existingInvoice != null)
        {
            throw new AppException("Đơn hàng này đã được xuất hóa đơn.", StatusCodes.Status400BadRequest);
        }

        if (donHang.TrangThaiDonHang != TrangThaiDonHang.DaGiao)
        {
            throw new AppException("Chỉ có thể xuất hóa đơn cho đơn hàng đã giao thành công.", StatusCodes.Status400BadRequest);
        }

        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);
        var hoaDon = await CreateHoaDonEntityAsync(donHangId, donHang.TongTienThanhToan, nhanVienId, cancellationToken);

        _db.HoaDons.Add(hoaDon);
        await _db.SaveChangesAsync(cancellationToken);

        await tx.CommitAsync(cancellationToken);
        return await GetHoaDonByIdAsync(hoaDon.MaHoaDon, nhanVienId, "nhan_vien", cancellationToken);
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

    public async Task<byte[]> ExportDonHangExcelAsync(DonHangFilterRequest req, CancellationToken cancellationToken = default)
    {
        var orders = await ApplyDonHangSort(BuildFilteredDonHangQuery(req), req.SortBy)
            .Select(d => new
            {
                d.MaCode,
                d.NgayTao,
                d.TenNguoiNhan,
                d.SdtNguoiNhan,
                d.DiaChiGiaoHang,
                d.PhuongThucThanhToan,
                d.TrangThaiThanhToan,
                d.TrangThaiDonHang,
                d.TienHang,
                d.TienGiamGia,
                d.PhiVanChuyen,
                d.TongTienThanhToan,
                SoHoaDon = d.HoaDon != null ? d.HoaDon.SoHoaDon : null
            })
            .ToListAsync(cancellationToken);

        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("DanhSachDonHang");

        const int colSpan = 14;
        ws.Cell(1, 1).Value = "SNACKSHOP - DANH SÁCH ĐƠN HÀNG THEO BỘ LỌC";
        ws.Range(1, 1, 1, colSpan).Merge();
        ws.Cell(1, 1).Style.Font.Bold = true;
        ws.Cell(1, 1).Style.Font.FontSize = 14;
        ws.Cell(1, 1).Style.Font.FontColor = XLColor.FromHtml("#EA580C");

        var filterNotes = new List<string> { $"Ngày xuất: {DateTime.UtcNow.AddHours(7):dd/MM/yyyy HH:mm}" };
        if (!string.IsNullOrWhiteSpace(req.Keyword)) filterNotes.Add($"Từ khóa: {req.Keyword.Trim()}");
        if (!string.IsNullOrWhiteSpace(req.TrangThai)) filterNotes.Add($"Trạng thái đơn: {FormatOrderStatusLabel(ParseTrangThaiDonHang(req.TrangThai))}");
        if (!string.IsNullOrWhiteSpace(req.TrangThaiThanhToan)) filterNotes.Add($"Thanh toán: {FormatPaymentStatusLabel(ParseTrangThaiThanhToan(req.TrangThaiThanhToan))}");
        if (req.TuNgay.HasValue || req.DenNgay.HasValue)
        {
            filterNotes.Add($"Ngày tạo: {(req.TuNgay.HasValue ? ToVnDate(req.TuNgay.Value).ToString("dd/MM/yyyy") : "...")} - {(req.DenNgay.HasValue ? ToVnDate(req.DenNgay.Value).ToString("dd/MM/yyyy") : "...")}");
        }
        ws.Cell(2, 1).Value = string.Join(" | ", filterNotes);
        ws.Range(2, 1, 2, colSpan).Merge();
        ws.Cell(2, 1).Style.Font.Italic = true;
        ws.Cell(2, 1).Style.Font.FontColor = XLColor.FromHtml("#64748B");

        ws.Cell(3, 1).Value = $"Tổng số đơn: {orders.Count} | Tổng giá trị đơn: {orders.Sum(x => x.TongTienThanhToan):N0} ₫";
        ws.Range(3, 1, 3, colSpan).Merge();
        ws.Cell(3, 1).Style.Font.Bold = true;

        var headers = new[]
        {
            "STT", "Mã đơn hàng", "Ngày tạo", "Người nhận", "Số điện thoại",
            "Địa chỉ giao", "Phương thức TT", "Thanh toán", "Trạng thái đơn",
            "Tiền hàng", "Giảm giá", "Phí giao", "Tổng phải trả", "Số hóa đơn"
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
        for (int i = 0; i < orders.Count; i++)
        {
            var o = orders[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = o.MaCode;
            ws.Cell(row, 3).Value = FormatStoredUtcToVnString(o.NgayTao);
            ws.Cell(row, 4).Value = o.TenNguoiNhan;
            ws.Cell(row, 5).Value = o.SdtNguoiNhan;
            ws.Cell(row, 6).Value = o.DiaChiGiaoHang;
            ws.Cell(row, 7).Value = FormatPaymentMethodLabel(o.PhuongThucThanhToan);
            ws.Cell(row, 8).Value = FormatPaymentStatusLabel(o.TrangThaiThanhToan);
            ws.Cell(row, 9).Value = FormatOrderStatusLabel(o.TrangThaiDonHang);
            ws.Cell(row, 10).Value = (double)o.TienHang;
            ws.Cell(row, 11).Value = (double)o.TienGiamGia;
            ws.Cell(row, 12).Value = (double)o.PhiVanChuyen;
            ws.Cell(row, 13).Value = (double)o.TongTienThanhToan;
            ws.Cell(row, 14).Value = o.SoHoaDon ?? string.Empty;

            for (int c = 10; c <= 13; c++)
            {
                ws.Cell(row, c).Style.NumberFormat.Format = "#,##0 \"₫\"";
                ws.Cell(row, c).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            }
            for (int c = 1; c <= colSpan; c++)
            {
                ws.Cell(row, c).Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
                ws.Cell(row, c).Style.Border.OutsideBorderColor = XLColor.FromHtml("#CBD5E1");
            }
            row++;
        }

        ws.Cell(row, 1).Value = $"TỔNG CỘNG ({orders.Count} đơn)";
        ws.Range(row, 1, row, 9).Merge();
        ws.Cell(row, 10).Value = (double)orders.Sum(x => x.TienHang);
        ws.Cell(row, 11).Value = (double)orders.Sum(x => x.TienGiamGia);
        ws.Cell(row, 12).Value = (double)orders.Sum(x => x.PhiVanChuyen);
        ws.Cell(row, 13).Value = (double)orders.Sum(x => x.TongTienThanhToan);
        for (int c = 1; c <= colSpan; c++)
        {
            var cell = ws.Cell(row, c);
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#FFEDD5");
            cell.Style.Font.FontColor = XLColor.FromHtml("#9A3412");
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            if (c >= 10 && c <= 13)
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

    #region Private Helper Methods

    private IQueryable<DonHang> QueryDonHangWithDetails() =>
        _db.DonHangs
            .AsNoTracking()
            .Include(d => d.KhachHang).ThenInclude(k => k.NguoiDung)
            .Include(d => d.ChuongTrinhKhuyenMai)
            .Include(d => d.ChiTietDonHangs).ThenInclude(ct => ct.SanPham)
            .Include(d => d.ChiTietDonHangs).ThenInclude(ct => ct.DanhGiaSanPham)
            .Include(d => d.LichSuDonHangs).ThenInclude(ls => ls.NguoiDung)
            .Include(d => d.HoaDon).ThenInclude(h => h!.NhanVien).ThenInclude(nv => nv!.NguoiDung);

    private IQueryable<HoaDon> QueryHoaDonWithDetails() =>
        _db.HoaDons
            .AsNoTracking()
            .Include(h => h.NhanVien).ThenInclude(nv => nv!.NguoiDung)
            .Include(h => h.DonHang).ThenInclude(d => d.KhachHang).ThenInclude(k => k.NguoiDung)
            .Include(h => h.DonHang).ThenInclude(d => d.ChiTietDonHangs).ThenInclude(ct => ct.SanPham);

    private async Task<(decimal TienGiamGia, decimal PhiVanChuyen, Guid? AppliedCtkmId, string? AppliedTenKm, string? AppliedVoucherCode)>
        ResolveOrderDiscountAndShippingAsync(
            Guid? khachHangId,
            decimal tienHang,
            string? maVoucher,
            Guid? maCtkm,
            bool includePromoLabels,
            CancellationToken cancellationToken)
    {
        decimal tienGiamGia = 0;
        Guid? appliedCtkmId = null;
        string? appliedTenKm = null;
        string? appliedVoucherCode = null;

        if (!string.IsNullOrWhiteSpace(maVoucher))
        {
            var voucherResult = await _khuyenMaiService.KiemTraVoucherAsync(khachHangId ?? Guid.Empty, maVoucher, tienHang, cancellationToken);
            tienGiamGia = voucherResult.TienGiamGia;
            appliedCtkmId = voucherResult.MaCtkm == Guid.Empty ? null : voucherResult.MaCtkm;
            if (includePromoLabels)
            {
                appliedTenKm = voucherResult.TenKm;
                appliedVoucherCode = voucherResult.MaCode;
            }
        }
        else if (maCtkm.HasValue)
        {
            tienGiamGia = await _khuyenMaiService.TinhTienGiamGiaAsync(maCtkm.Value, tienHang, khachHangId, cancellationToken);
            appliedCtkmId = maCtkm.Value;
            if (includePromoLabels)
            {
                var ctkm = await _db.ChuongTrinhKhuyenMais.FirstOrDefaultAsync(c => c.MaCtkm == maCtkm.Value, cancellationToken);
                appliedTenKm = ctkm?.TenKm;
            }
        }
        else
        {
            var autoPromo = await FindBestInvoicePromotionAsync(tienHang, cancellationToken);
            if (autoPromo != null)
            {
                tienGiamGia = autoPromo.Value.Discount;
                appliedCtkmId = autoPromo.Value.Ctkm.MaCtkm;
                if (includePromoLabels)
                {
                    appliedTenKm = autoPromo.Value.Ctkm.TenKm;
                }
            }
        }

        var phiVanChuyen = tienHang >= 200000m ? 0m : 20000m;

        tienGiamGia = Math.Min(tienGiamGia, tienHang);
        return (tienGiamGia, phiVanChuyen, appliedCtkmId, appliedTenKm, appliedVoucherCode);
    }

    private async Task<HoaDon> CreateHoaDonEntityAsync(Guid donHangId, decimal tongTienThanhToan, Guid? nhanVienId, CancellationToken cancellationToken)
    {
        var soHoaDon = await GenerateDailyCodeAsync("HD", cancellationToken);
        var isNv = nhanVienId.HasValue && await _db.NhanViens.AnyAsync(n => n.MaNguoiDung == nhanVienId.Value, cancellationToken);
        var validNvId = isNv ? nhanVienId : await _db.NhanViens.Select(n => (Guid?)n.MaNguoiDung).FirstOrDefaultAsync(cancellationToken);

        return new HoaDon
        {
            MaHoaDon = Guid.NewGuid(),
            MaDonHang = donHangId,
            MaNhanVien = validNvId,
            SoHoaDon = soHoaDon,
            TongTien = tongTienThanhToan,
            NgayXuatHoaDon = DateTime.UtcNow
        };
    }

    private async Task<DonHangDto> GetByIdInternalAsync(Guid id, CancellationToken cancellationToken)
    {
        var donHang = await QueryDonHangWithDetails()
            .FirstOrDefaultAsync(d => d.MaDonHang == id, cancellationToken);

        if (donHang == null)
        {
            throw new AppException("Không tìm thấy đơn hàng sau khi lưu.", StatusCodes.Status404NotFound);
        }

        return _mapper.Map<DonHangDto>(donHang);
    }

    private async Task<List<ChiTietDatHangRequest>> ResolveOrderItemsAsync(Guid? khachHangId, List<ChiTietDatHangRequest>? reqItems, CancellationToken cancellationToken)
    {
        if (reqItems != null && reqItems.Any())
        {
            foreach (var item in reqItems)
            {
                if (item.SoLuong <= 0)
                {
                    throw new AppException("Số lượng sản phẩm đặt hàng phải lớn hơn 0.", StatusCodes.Status400BadRequest);
                }
            }

            return reqItems
                .GroupBy(i => i.MaSanPham)
                .Select(g => new ChiTietDatHangRequest
                {
                    MaSanPham = g.Key,
                    SoLuong = g.Sum(x => x.SoLuong)
                })
                .ToList();
        }

        if (!khachHangId.HasValue || khachHangId.Value == Guid.Empty)
        {
            throw new AppException("Danh sách sản phẩm không được để trống.", StatusCodes.Status400BadRequest);
        }

        var cartItems = await _db.ChiTietGioHangs
            .AsNoTracking()
            .Where(c => c.MaKhachHang == khachHangId.Value)
            .ToListAsync(cancellationToken);

        if (cartItems.Count == 0)
        {
            throw new AppException("Giỏ hàng của bạn đang trống.", StatusCodes.Status400BadRequest);
        }

        return cartItems.Select(c => new ChiTietDatHangRequest
        {
            MaSanPham = c.MaSanPham,
            SoLuong = c.SoLuong
        }).ToList();
    }

    private async Task<(decimal TienHangChuaGiam, decimal TienGiamSanPham, decimal TienHang, List<ChiTietTinhTamDto> Items)> CalculateProductPricesAsync(
        List<ChiTietDatHangRequest> items, CancellationToken cancellationToken)
    {
        var productIds = items.Select(i => i.MaSanPham).Distinct().ToList();
        var products = await _db.SanPhams
            .AsNoTracking()
            .Include(s => s.KhuyenMaiTheoSanPhams)
                .ThenInclude(km => km.ChuongTrinhKhuyenMai)
            .Where(s => productIds.Contains(s.MaSanPham))
            .ToDictionaryAsync(s => s.MaSanPham, cancellationToken);

        var now = DateTime.UtcNow;
        var resultList = new List<ChiTietTinhTamDto>();
        decimal tienHangChuaGiam = 0;
        decimal tienHang = 0;

        foreach (var item in items)
        {
            if (!products.TryGetValue(item.MaSanPham, out var product))
            {
                throw new AppException($"Không tìm thấy sản phẩm với mã '{item.MaSanPham}'.", StatusCodes.Status404NotFound);
            }

            if (product.TrangThai != TrangThaiSanPham.DangBan)
            {
                throw new AppException($"Sản phẩm '{product.TenSanPham}' hiện đang ngừng bán.", StatusCodes.Status400BadRequest);
            }

            if (product.SoLuongTon < item.SoLuong)
            {
                throw new AppException($"Sản phẩm '{product.TenSanPham}' không đủ tồn kho (còn {product.SoLuongTon}, yêu cầu {item.SoLuong}).", StatusCodes.Status400BadRequest);
            }

            var donGiaGoc = product.GiaBan;
            var donGiaSauGiam = donGiaGoc;

            var activePromos = product.KhuyenMaiTheoSanPhams
                .Where(km => km.ChuongTrinhKhuyenMai != null &&
                             now >= km.ChuongTrinhKhuyenMai.NgayBatDau &&
                             now <= km.ChuongTrinhKhuyenMai.NgayKetThuc)
                .ToList();

            if (activePromos.Any())
            {
                decimal lowestPrice = donGiaGoc;
                foreach (var km in activePromos)
                {
                    decimal price = donGiaGoc;
                    if (km.LoaiGiamGia == LoaiGiamGia.PhanTram)
                    {
                        price = Math.Max(0, donGiaGoc - (donGiaGoc * km.GiaTriGiam / 100m));
                    }
                    else if (km.LoaiGiamGia == LoaiGiamGia.SoTien)
                    {
                        price = Math.Max(0, donGiaGoc - km.GiaTriGiam);
                    }
                    if (price < lowestPrice) lowestPrice = price;
                }
                donGiaSauGiam = lowestPrice;
            }

            var thanhTienGoc = donGiaGoc * item.SoLuong;
            var thanhTien = donGiaSauGiam * item.SoLuong;
            var tienGiam = thanhTienGoc - thanhTien;

            tienHangChuaGiam += thanhTienGoc;
            tienHang += thanhTien;

            resultList.Add(new ChiTietTinhTamDto
            {
                MaSanPham = product.MaSanPham,
                TenSanPham = product.TenSanPham,
                HinhAnhDaiDien = product.HinhAnhDaiDien,
                SoLuong = item.SoLuong,
                DonGiaGoc = donGiaGoc,
                DonGia = donGiaSauGiam,
                ThanhTien = thanhTien,
                TienGiam = tienGiam
            });
        }

        var tienGiamSanPham = tienHangChuaGiam - tienHang;
        return (tienHangChuaGiam, tienGiamSanPham, tienHang, resultList);
    }

    private async Task<(ChuongTrinhKhuyenMai Ctkm, decimal Discount)?> FindBestInvoicePromotionAsync(decimal tongTienHang, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var activeHoaDonPromos = await _db.ChuongTrinhKhuyenMais
            .AsNoTracking()
            .Include(c => c.KhuyenMaiTheoHoaDon)
            .Where(c => c.KhuyenMaiTheoHoaDon != null &&
                        now >= c.NgayBatDau && now <= c.NgayKetThuc &&
                        tongTienHang >= c.KhuyenMaiTheoHoaDon.GiaTriDonToiThieu)
            .ToListAsync(cancellationToken);

        ChuongTrinhKhuyenMai? bestCtkm = null;
        decimal maxDiscount = 0;

        foreach (var ctkm in activeHoaDonPromos)
        {
            var hd = ctkm.KhuyenMaiTheoHoaDon!;
            decimal discount = 0;
            if (hd.LoaiGiamGia == LoaiGiamGia.PhanTram)
            {
                discount = tongTienHang * (hd.GiaTriGiam / 100m);
                if (hd.GiamToiDa.HasValue && discount > hd.GiamToiDa.Value)
                {
                    discount = hd.GiamToiDa.Value;
                }
            }
            else
            {
                discount = Math.Min(hd.GiaTriGiam, tongTienHang);
            }

            if (discount > maxDiscount)
            {
                maxDiscount = discount;
                bestCtkm = ctkm;
            }
        }

        if (bestCtkm != null && maxDiscount > 0)
        {
            return (bestCtkm, maxDiscount);
        }

        return null;
    }

    private async Task<string> GenerateDailyCodeAsync(string type, CancellationToken cancellationToken)
    {
        var prefix = $"{type}{DateTime.UtcNow:yyyyMMdd}";
        // The calling transaction holds this counter row until the order or invoice commits.
        await _db.Database.ExecuteSqlInterpolatedAsync(
            $"UPDATE dbo.bo_dem_ma WITH (UPDLOCK, HOLDLOCK) SET so_cuoi = so_cuoi + 1 WHERE tien_to = {prefix}; IF @@ROWCOUNT = 0 INSERT INTO dbo.bo_dem_ma (tien_to, so_cuoi) VALUES ({prefix}, 1);",
            cancellationToken);
        var sequence = await _db.Database
            .SqlQuery<long>($"SELECT so_cuoi AS [Value] FROM dbo.bo_dem_ma WHERE tien_to = {prefix}")
            .SingleAsync(cancellationToken);
        return $"{prefix}{sequence:D3}";
    }

    private static PhuongThucThanhToan ParsePhuongThucThanhToan(string? value)
    {
        var normalized = (value ?? "cod").Trim().ToLowerInvariant();
        return normalized switch
        {
            "cod" => PhuongThucThanhToan.Cod,
            "chuyen_khoan" or "chuyenkhoan" or "bank_transfer" => PhuongThucThanhToan.ChuyenKhoan,
            "vi_dien_tu" or "vidientu" or "e_wallet" or "momo" or "zalopay" => PhuongThucThanhToan.ViDienTu,
            "the" or "card" or "credit_card" => PhuongThucThanhToan.The,
            _ => throw new AppException($"Phương thức thanh toán '{value}' không hợp lệ. Hỗ trợ: cod, chuyen_khoan, vi_dien_tu, the.", StatusCodes.Status400BadRequest)
        };
    }

    private static TrangThaiDonHang ParseTrangThaiDonHang(string? value)
    {
        var normalized = (value ?? string.Empty).Trim().ToLowerInvariant();
        return normalized switch
        {
            "cho_xac_nhan" or "choxacnhan" => TrangThaiDonHang.ChoXacNhan,
            "da_xac_nhan" or "daxacnhan" => TrangThaiDonHang.DaXacNhan,
            "dang_giao" or "danggiao" => TrangThaiDonHang.DangGiao,
            "da_giao" or "dagiao" => TrangThaiDonHang.DaGiao,
            "da_huy" or "dahuy" => TrangThaiDonHang.DaHuy,
            _ => throw new AppException($"Trạng thái đơn hàng '{value}' không hợp lệ. Hỗ trợ: cho_xac_nhan, da_xac_nhan, dang_giao, da_giao, da_huy.", StatusCodes.Status400BadRequest)
        };
    }

    private static TrangThaiThanhToan ParseTrangThaiThanhToan(string? value)
    {
        var normalized = (value ?? string.Empty).Trim().ToLowerInvariant();
        return normalized switch
        {
            "chua_thanh_toan" or "chuathanhtoan" => TrangThaiThanhToan.ChuaThanhToan,
            "da_thanh_toan" or "dathanhtoan" => TrangThaiThanhToan.DaThanhToan,
            "da_hoan_tien" or "dahoantien" => TrangThaiThanhToan.DaHoanTien,
            _ => throw new AppException($"Trạng thái thanh toán '{value}' không hợp lệ. Hỗ trợ: chua_thanh_toan, da_thanh_toan, da_hoan_tien.", StatusCodes.Status400BadRequest)
        };
    }

    private IQueryable<DonHang> BuildFilteredDonHangQuery(DonHangFilterRequest req)
    {
        var query = _db.DonHangs.AsNoTracking();

        if (req.MaKhachHang.HasValue)
        {
            query = query.Where(d => d.MaKhachHang == req.MaKhachHang.Value);
        }

        if (!string.IsNullOrWhiteSpace(req.TrangThai))
        {
            var status = ParseTrangThaiDonHang(req.TrangThai);
            query = query.Where(d => d.TrangThaiDonHang == status);
        }

        if (!string.IsNullOrWhiteSpace(req.TrangThaiThanhToan))
        {
            var paymentStatus = ParseTrangThaiThanhToan(req.TrangThaiThanhToan);
            query = query.Where(d => d.TrangThaiThanhToan == paymentStatus);
        }

        if (req.TuNgay.HasValue)
        {
            var startUtc = ToUtcStartOfVnDay(req.TuNgay.Value);
            query = query.Where(d => d.NgayTao >= startUtc);
        }

        if (req.DenNgay.HasValue)
        {
            var endUtc = ToUtcExclusiveEndOfVnDay(req.DenNgay.Value);
            query = query.Where(d => d.NgayTao < endUtc);
        }

        if (!string.IsNullOrWhiteSpace(req.Keyword))
        {
            var kw = req.Keyword.Trim();
            query = query.Where(d => d.MaCode.Contains(kw) ||
                                     d.TenNguoiNhan.Contains(kw) ||
                                     d.SdtNguoiNhan.Contains(kw));
        }

        return query;
    }

    private static IQueryable<DonHang> ApplyDonHangSort(IQueryable<DonHang> query, string? sortBy)
    {
        var normalized = (sortBy ?? "ngay_tao_desc").Trim().ToLowerInvariant();
        return normalized switch
        {
            "ngay_tao_asc" => query.OrderBy(d => d.NgayTao).ThenBy(d => d.MaDonHang),
            "tong_tien_desc" => query.OrderByDescending(d => d.TongTienThanhToan).ThenByDescending(d => d.NgayTao).ThenBy(d => d.MaDonHang),
            "tong_tien_asc" => query.OrderBy(d => d.TongTienThanhToan).ThenByDescending(d => d.NgayTao).ThenBy(d => d.MaDonHang),
            _ => query.OrderByDescending(d => d.NgayTao).ThenBy(d => d.MaDonHang),
        };
    }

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

    private static DateTime ToVnDate(DateTime dt) => dt.Kind switch
    {
        DateTimeKind.Utc => dt.AddHours(7).Date,
        DateTimeKind.Local => dt.ToUniversalTime().AddHours(7).Date,
        _ => dt.Date
    };

    private static DateTime ToUtcStartOfVnDay(DateTime dt) =>
        DateTime.SpecifyKind(ToVnDate(dt).AddHours(-7), DateTimeKind.Utc);

    private static DateTime ToUtcExclusiveEndOfVnDay(DateTime dt) =>
        DateTime.SpecifyKind(ToVnDate(dt).AddDays(1).AddHours(-7), DateTimeKind.Utc);

    private static string FormatStoredUtcToVnString(DateTime dt)
    {
        var vn = dt.Kind == DateTimeKind.Local ? dt.ToUniversalTime().AddHours(7) : dt.AddHours(7);
        return vn.ToString("dd/MM/yyyy HH:mm");
    }

    private static string FormatOrderStatusLabel(TrangThaiDonHang status) => status switch
    {
        TrangThaiDonHang.ChoXacNhan => "Chờ xác nhận",
        TrangThaiDonHang.DaXacNhan => "Đã xác nhận",
        TrangThaiDonHang.DangGiao => "Đang giao",
        TrangThaiDonHang.DaGiao => "Đã giao",
        TrangThaiDonHang.DaHuy => "Đã hủy",
        _ => status.ToSnakeCase()
    };

    private static string FormatPaymentStatusLabel(TrangThaiThanhToan status) => status switch
    {
        TrangThaiThanhToan.ChuaThanhToan => "Chưa thanh toán",
        TrangThaiThanhToan.DaThanhToan => "Đã thanh toán",
        TrangThaiThanhToan.DaHoanTien => "Đã hoàn tiền",
        _ => status.ToSnakeCase()
    };

    private static string FormatPaymentMethodLabel(PhuongThucThanhToan method) => method switch
    {
        PhuongThucThanhToan.Cod => "COD",
        PhuongThucThanhToan.ChuyenKhoan => "Chuyển khoản",
        PhuongThucThanhToan.ViDienTu => "Ví điện tử",
        PhuongThucThanhToan.The => "Thẻ",
        _ => method.ToSnakeCase()
    };

    #endregion
}
