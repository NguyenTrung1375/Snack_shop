namespace SnackShop.Application.DTOs.BaoCao;

public class TopKhachHangDto
{
    public int Hang { get; set; }
    public Guid MaKhachHang { get; set; }
    public string TenKhachHang { get; set; } = string.Empty;
    public string? SoDienThoai { get; set; }
    public int SoHoaDon { get; set; }
    public decimal TongChiTieu { get; set; }
}
