using AutoMapper;
using SnackShop.Application.Common;
using SnackShop.Application.DTOs.Auth;
using SnackShop.Application.DTOs.DonHang;
using SnackShop.Application.DTOs.HoaDon;
using SnackShop.Application.DTOs.KhoHang;
using SnackShop.Application.DTOs.NguoiDung;
using SnackShop.Application.DTOs.SanPham;
using SnackShop.Application.DTOs.ThongBao;
using SnackShop.Domain.Entities;

namespace SnackShop.Application.Mappings;

public class MappingProfile : Profile
{
    public MappingProfile()
    {
        // Auth
        CreateMap<NguoiDung, UserProfileDto>()
            .ForMember(d => d.VaiTro, opt => opt.MapFrom(s => s.VaiTro.ToSnakeCase()))
            .ForMember(d => d.TrangThai, opt => opt.MapFrom(s => s.TrangThai.ToSnakeCase()));

        CreateMap<NguoiDung, AuthResponse>()
            .ForMember(d => d.Token, opt => opt.Ignore())
            .ForMember(d => d.AccessToken, opt => opt.Ignore())
            .ForMember(d => d.VaiTro, opt => opt.MapFrom(s => s.VaiTro.ToSnakeCase()));

        // DanhGiaSanPham
        CreateMap<DanhGiaSanPham, DanhGiaSanPhamDto>()
            .ForMember(d => d.TenKhachHang, opt => opt.MapFrom(s => s.KhachHang != null && s.KhachHang.NguoiDung != null ? $"{s.KhachHang.NguoiDung.HoLot} {s.KhachHang.NguoiDung.Ten}".Trim() : string.Empty));

        // DonHang & HoaDon
        CreateMap<DonHang, DonHangDto>()
            .ForMember(d => d.PhuongThucThanhToan, opt => opt.MapFrom(s => s.PhuongThucThanhToan.ToSnakeCase()))
            .ForMember(d => d.TrangThaiThanhToan, opt => opt.MapFrom(s => s.TrangThaiThanhToan.ToSnakeCase()))
            .ForMember(d => d.TrangThaiDonHang, opt => opt.MapFrom(s => s.TrangThaiDonHang.ToSnakeCase()))
            .ForMember(d => d.TenKhachHang, opt => opt.MapFrom(s => s.KhachHang != null && s.KhachHang.NguoiDung != null ? $"{s.KhachHang.NguoiDung.HoLot} {s.KhachHang.NguoiDung.Ten}".Trim() : null))
            .ForMember(d => d.TenKm, opt => opt.MapFrom(s => s.ChuongTrinhKhuyenMai != null ? s.ChuongTrinhKhuyenMai.TenKm : null))
            .ForMember(d => d.ChiTiets, opt => opt.MapFrom(s => s.ChiTietDonHangs))
            .ForMember(d => d.LichSus, opt => opt.MapFrom(s => s.LichSuDonHangs));

        CreateMap<ChiTietDonHang, ChiTietDonHangDto>()
            .ForMember(d => d.TenSanPham, opt => opt.MapFrom(s => s.SanPham != null ? s.SanPham.TenSanPham : string.Empty))
            .ForMember(d => d.HinhAnhDaiDien, opt => opt.MapFrom(s => s.SanPham != null ? s.SanPham.HinhAnhDaiDien : null))
            .ForMember(d => d.DaDanhGia, opt => opt.MapFrom(s => s.DanhGiaSanPham != null));

        CreateMap<LichSuDonHang, LichSuDonHangDto>()
            .ForMember(d => d.TenNguoiThucHien, opt => opt.MapFrom(s => s.NguoiDung != null ? $"{s.NguoiDung.HoLot} {s.NguoiDung.Ten}".Trim() : null))
            .ForMember(d => d.TrangThai, opt => opt.MapFrom(s => s.TrangThai.ToSnakeCase()));

        CreateMap<HoaDon, HoaDonDto>()
            .ForMember(d => d.MaCodeDonHang, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.MaCode : string.Empty))
            .ForMember(d => d.TenNhanVien, opt => opt.MapFrom(s => s.NhanVien != null && s.NhanVien.NguoiDung != null ? $"{s.NhanVien.NguoiDung.HoLot} {s.NhanVien.NguoiDung.Ten}".Trim() : null))
            .ForMember(d => d.TongTienThanhToan, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.TongTienThanhToan : 0))
            .ForMember(d => d.PhiVanChuyen, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.PhiVanChuyen : 0))
            .ForMember(d => d.TienGiamGia, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.TienGiamGia : 0))
            .ForMember(d => d.TenKhachHang, opt => opt.MapFrom(s => s.DonHang != null && s.DonHang.KhachHang != null && s.DonHang.KhachHang.NguoiDung != null ? $"{s.DonHang.KhachHang.NguoiDung.HoLot} {s.DonHang.KhachHang.NguoiDung.Ten}".Trim() : string.Empty))
            .ForMember(d => d.SdtKhachHang, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.SdtNguoiNhan : string.Empty))
            .ForMember(d => d.DiaChiGiaoHang, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.DiaChiGiaoHang : string.Empty))
            .ForMember(d => d.PhuongThucThanhToan, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.PhuongThucThanhToan.ToSnakeCase() : string.Empty))
            .ForMember(d => d.TrangThaiThanhToan, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.TrangThaiThanhToan.ToSnakeCase() : string.Empty))
            .ForMember(d => d.ChiTiets, opt => opt.MapFrom(s => s.DonHang != null ? s.DonHang.ChiTietDonHangs : new List<ChiTietDonHang>()));

        // ThongBao
        CreateMap<ThongBao, ThongBaoDto>();

        // KhoHang — Nhà cung cấp
        CreateMap<NhaCungCap, NhaCungCapDto>();

        // KhoHang — Đơn nhập hàng
        CreateMap<DonNhapHang, DonNhapHangDto>()
            .ForMember(d => d.TenNhaCungCap, opt => opt.MapFrom(s => s.NhaCungCap != null ? s.NhaCungCap.TenNhaCungCap : string.Empty))
            .ForMember(d => d.TenNhanVien, opt => opt.MapFrom(s => s.NhanVien != null && s.NhanVien.NguoiDung != null ? $"{s.NhanVien.NguoiDung.HoLot} {s.NhanVien.NguoiDung.Ten}".Trim() : string.Empty))
            .ForMember(d => d.ChiTiets, opt => opt.MapFrom(s => s.ChiTietNhapHangs));

        CreateMap<ChiTietNhapHang, ChiTietNhapHangDto>()
            .ForMember(d => d.TenSanPham, opt => opt.MapFrom(s => s.SanPham != null ? s.SanPham.TenSanPham : string.Empty));

        // KhoHang — View sắp hết hàng
        CreateMap<SanPhamSapHetHangView, SanPhamSapHetHangDto>();

        // NguoiDung
        CreateMap<NguoiDung, NguoiDungDto>()
            .ForMember(d => d.VaiTro, opt => opt.MapFrom(s => s.VaiTro.ToSnakeCase()))
            .ForMember(d => d.TrangThai, opt => opt.MapFrom(s => s.TrangThai.ToSnakeCase()));

        // NhanVien
        CreateMap<NhanVien, NhanVienDto>()
            .ForMember(d => d.HoLot, opt => opt.MapFrom(s => s.NguoiDung != null ? s.NguoiDung.HoLot : string.Empty))
            .ForMember(d => d.Ten, opt => opt.MapFrom(s => s.NguoiDung != null ? s.NguoiDung.Ten : string.Empty))
            .ForMember(d => d.Email, opt => opt.MapFrom(s => s.NguoiDung != null ? s.NguoiDung.Email : string.Empty))
            .ForMember(d => d.SoDienThoai, opt => opt.MapFrom(s => s.NguoiDung != null ? s.NguoiDung.SoDienThoai : null))
            .ForMember(d => d.TrangThai, opt => opt.MapFrom(s => s.NguoiDung != null ? s.NguoiDung.TrangThai.ToSnakeCase() : string.Empty))
            .ForMember(d => d.VaiTro, opt => opt.MapFrom(s => s.NguoiDung != null ? s.NguoiDung.VaiTro.ToSnakeCase() : string.Empty));
    }
}
