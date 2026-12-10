using SnackShop.Application.Common;
using SnackShop.Application.DTOs.HoaDon;

namespace SnackShop.Application.Interfaces;

public interface IHoaDonService
{
    Task<HoaDonDto> GetHoaDonByIdAsync(Guid hoaDonOrDonHangId, Guid? currentUserId, string? currentUserRole, CancellationToken cancellationToken = default);
    Task<PagedResult<HoaDonDto>> GetAllHoaDonAsync(HoaDonFilterRequest req, CancellationToken cancellationToken = default);
    Task<HoaDonDto> TraCuuHoaDonAsync(string query, Guid? currentUserId, string? currentUserRole, CancellationToken cancellationToken = default);
    Task<List<NhanVienHoaDonOptionDto>> GetHoaDonNhanVienOptionsAsync(CancellationToken cancellationToken = default);
    Task<byte[]> ExportHoaDonExcelAsync(HoaDonFilterRequest req, CancellationToken cancellationToken = default);
}
