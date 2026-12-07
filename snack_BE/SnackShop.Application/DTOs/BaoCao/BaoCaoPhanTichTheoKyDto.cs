namespace SnackShop.Application.DTOs.BaoCao;

public class BaoCaoPhanTichTheoKyDto
{
    public int Nam { get; set; }
    public string XemTheo { get; set; } = "san_pham"; // san_pham | nhan_vien | khach_hang
    public string KyBaoCao { get; set; } = "quy"; // quy | thang
    public string HienThi { get; set; } = "top_10"; // top_10 | top_20 | tat_ca
    public string NhanChiTieu { get; set; } = string.Empty;
    public string DonViTinh { get; set; } = "VND";
    public List<KyBaoCaoMetaDto> KyList { get; set; } = new();
    public int TongSoDoiTuong { get; set; }
    public List<BaoCaoDoiTuongKyRowDto> Items { get; set; } = new();
    public Dictionary<string, decimal> TongDangHienThi { get; set; } = new();
    public Dictionary<string, decimal> TongToanKy { get; set; } = new();
    public List<Top5TheoKyDto> Top5TheoKy { get; set; } = new();
}

public class KyBaoCaoMetaDto
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string FullLabel { get; set; } = string.Empty;
}

public class BaoCaoDoiTuongKyRowDto
{
    public int Hang { get; set; }
    public string MaDoiTuong { get; set; } = string.Empty;
    public string MaHienThi { get; set; } = string.Empty;
    public string TenDoiTuong { get; set; } = string.Empty;
    public string? ThongTinPhu { get; set; }
    public Dictionary<string, decimal> GiaTriTheoKy { get; set; } = new();
    public long SoLuongNam { get; set; }
    public decimal TongNam { get; set; }
}

public class Top5TheoKyDto
{
    public string KyKey { get; set; } = string.Empty;
    public string KyLabel { get; set; } = string.Empty;
    public string KyFullLabel { get; set; } = string.Empty;
    public decimal TongKy { get; set; }
    public List<Top5DoiTuongItemDto> Items { get; set; } = new();
}

public class Top5DoiTuongItemDto
{
    public int Hang { get; set; }
    public string MaDoiTuong { get; set; } = string.Empty;
    public string TenDoiTuong { get; set; } = string.Empty;
    public string TenRutGon { get; set; } = string.Empty;
    public decimal GiaTri { get; set; }
    public long SoLuong { get; set; }
    public string? DonViTinh { get; set; }
    public long? SoHoaDon { get; set; }
    public string MauSac { get; set; } = string.Empty;
}
