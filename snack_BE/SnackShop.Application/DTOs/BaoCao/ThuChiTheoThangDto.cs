namespace SnackShop.Application.DTOs.BaoCao;

public class ThuChiTheoThangDto
{
    public int Nam { get; set; }
    public DateTime? TuNgay { get; set; }
    public DateTime? DenNgay { get; set; }
    public decimal TongThu { get; set; }
    public decimal TongChi { get; set; }
    public decimal LoiNhuan { get; set; }
    public long TongDon { get; set; }
    public List<ChiTietThuChiThangItemDto> ChiTiet { get; set; } = new();
}

public class ChiTietThuChiThangItemDto
{
    public int Thang { get; set; }
    public string? NhanHienThi { get; set; }
    public string? NhanDayDu { get; set; }
    public decimal Thu { get; set; }
    public decimal Chi { get; set; }
    public decimal LoiNhuan { get; set; }
    public long SoDon { get; set; }
}
