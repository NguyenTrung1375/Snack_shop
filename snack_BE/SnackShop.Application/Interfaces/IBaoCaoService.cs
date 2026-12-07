using SnackShop.Application.Common;
using SnackShop.Application.DTOs.BaoCao;

namespace SnackShop.Application.Interfaces;

public interface IBaoCaoService
{
    Task<TongQuanDieuHanhDto> GetTongQuanDieuHanhAsync(CancellationToken cancellationToken = default);
    Task<List<DoanhThuTheoThangDto>> GetDoanhThuTheoThangAsync(int? nam, CancellationToken cancellationToken = default);
    Task<ThuChiTheoThangDto> GetThuChiTheoThangAsync(int? nam = null, DateTime? tuNgay = null, DateTime? denNgay = null, CancellationToken cancellationToken = default);
    Task<PagedResult<SanPhamBanChayDto>> GetSanPhamBanChayAsync(DateTime? tuNgay = null, DateTime? denNgay = null, int page = 1, int pageSize = 20, CancellationToken cancellationToken = default);
    Task<List<TopKhachHangDto>> GetTopKhachHangAsync(DateTime? tuNgay = null, DateTime? denNgay = null, int top = 10, CancellationToken cancellationToken = default);
    
    // 4 dạng thống kê chuyên sâu theo yêu cầu của Giảng viên:
    // a) Thống kê tổng tiền hóa đơn từ ngày a đến ngày b
    Task<ThongKeTheoKhoangNgayDto> GetThongKeTheoKhoangNgayAsync(DateTime tuNgay, DateTime denNgay, CancellationToken cancellationToken = default);
    
    // b) Thống kê Thu - Chi - Lợi nhuận theo Quý và Năm (có thể lọc theo khoảng ngày)
    Task<ThongKeThuChiLoiNhuanDto> GetThuChiLoiNhuanTheoQuyAsync(int nam, DateTime? tuNgay = null, DateTime? denNgay = null, CancellationToken cancellationToken = default);
    
    // c) Thống kê tổng tiền HĐ theo Nhân viên & Năm (và tương tự cho Khách hàng)
    Task<ThongKeDoiTuongTheoNamDto> GetDoanhThuTheoNhanVienAsync(List<int>? danhSachNam = null, CancellationToken cancellationToken = default);
    Task<ThongKeNhanVienTheoQuyDto> GetDoanhThuNhanVienTheoQuyAsync(int nam, DateTime? tuNgay = null, DateTime? denNgay = null, CancellationToken cancellationToken = default);
    Task<ThongKeDoiTuongTheoNamDto> GetDoanhThuTheoKhachHangAsync(List<int>? danhSachNam = null, CancellationToken cancellationToken = default);
    
    // d) Thống kê tổng tiền HĐ theo Sản phẩm & Quý - năm
    Task<ThongKeSanPhamTheoQuyDto> GetDoanhThuSanPhamTheoQuyAsync(int nam, CancellationToken cancellationToken = default);

    // Phân tích doanh thu theo kỳ (Sản phẩm / Nhân viên / Khách hàng × Quý / Tháng)
    Task<BaoCaoPhanTichTheoKyDto> GetPhanTichTheoKyAsync(
        int? nam = null,
        string? xemTheo = null,
        string? kyBaoCao = null,
        string? hienThi = null,
        CancellationToken cancellationToken = default);

    // Xuất báo cáo ra định dạng file Excel và PDF
    Task<byte[]> ExportExcelAsync(
        string? loaiBaoCao,
        int? nam,
        DateTime? tuNgay,
        DateTime? denNgay,
        string? xemTheo = null,
        string? kyBaoCao = null,
        string? hienThi = null,
        CancellationToken cancellationToken = default);

    Task<byte[]> ExportPdfAsync(
        string? loaiBaoCao,
        int? nam,
        DateTime? tuNgay,
        DateTime? denNgay,
        string? xemTheo = null,
        string? kyBaoCao = null,
        string? hienThi = null,
        CancellationToken cancellationToken = default);
}
