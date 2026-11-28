namespace SnackShop.Application.DTOs.BaoCao;

public class ThongKeNhanVienTheoQuyDto
{
    public int Nam { get; set; }
    public DateTime? TuNgay { get; set; }
    public DateTime? DenNgay { get; set; }
    public List<NhanVienQuyRowDto> Items { get; set; } = new();
    public NhanVienQuyRowDto TongCongToanBo { get; set; } = new();
}

public class NhanVienQuyRowDto
{
    public Guid? MaNhanVien { get; set; }
    public string MaDinhDanh { get; set; } = string.Empty;
    public string TenNhanVien { get; set; } = string.Empty;
    public decimal Q1 { get; set; }
    public decimal Q2 { get; set; }
    public decimal Q3 { get; set; }
    public decimal Q4 { get; set; }
    public decimal TongCong { get; set; }
}
