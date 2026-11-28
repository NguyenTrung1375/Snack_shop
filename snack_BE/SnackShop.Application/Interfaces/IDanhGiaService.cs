using SnackShop.Application.DTOs.DanhGia;
using SnackShop.Application.DTOs.SanPham;

namespace SnackShop.Application.Interfaces;

public interface IDanhGiaService
{
    Task<List<DanhGiaSanPhamDto>> GetDanhGiaNoiBatAsync(int limit = 12, string? sapXep = "moi_nhat", CancellationToken cancellationToken = default);
    Task<DanhGiaSanPhamDto> TaoDanhGiaAsync(Guid khachHangId, TaoDanhGiaRequest req, CancellationToken cancellationToken = default);
}
