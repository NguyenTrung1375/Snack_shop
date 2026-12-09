using AutoMapper;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;
using SnackShop.Application.Common;
using SnackShop.Application.DTOs.DanhGia;
using SnackShop.Application.DTOs.SanPham;
using SnackShop.Application.Interfaces;
using SnackShop.Domain.Entities;
using SnackShop.Domain.Enums;

namespace SnackShop.Application.Services;

public class DanhGiaService : IDanhGiaService
{
    private readonly IAppDbContext _db;
    private readonly IMapper _mapper;

    public DanhGiaService(IAppDbContext db, IMapper mapper)
    {
        _db = db;
        _mapper = mapper;
    }

    public async Task<List<DanhGiaSanPhamDto>> GetDanhGiaNoiBatAsync(
        int limit = 12,
        string? sapXep = "moi_nhat",
        CancellationToken cancellationToken = default)
    {
        var size = limit > 0 && limit <= 50 ? limit : 12;
        var isMoiNhat = sapXep == "moi_nhat";

        var items = await _db.DanhGiaSanPhams
            .AsNoTracking()
            .Where(d => !string.IsNullOrEmpty(d.BinhLuan))
            .OrderByDescending(d => d.NgayTao)
            .Take(isMoiNhat ? size : size * 3)
            .Select(d => new DanhGiaSanPhamDto
            {
                MaDanhGia = d.MaDanhGia,
                MaSanPham = d.MaSanPham,
                TenSanPham = d.SanPham.TenSanPham,
                HinhAnhSanPham = d.SanPham.HinhAnhDaiDien,
                MaKhachHang = d.MaKhachHang,
                TenKhachHang = d.KhachHang.NguoiDung != null
                    ? $"{d.KhachHang.NguoiDung.HoLot} {d.KhachHang.NguoiDung.Ten}".Trim()
                    : "Khách hàng",
                SoSao = d.SoSao,
                BinhLuan = d.BinhLuan,
                NgayTao = d.NgayTao
            })
            .ToListAsync(cancellationToken);

        return isMoiNhat
            ? items
            : items.OrderBy(_ => Random.Shared.Next()).Take(size).ToList();
    }

    public async Task<DanhGiaSanPhamDto> TaoDanhGiaAsync(Guid khachHangId, TaoDanhGiaRequest req, CancellationToken cancellationToken = default)
    {
        if (req.SoSao < 1 || req.SoSao > 5)
        {
            throw new AppException("Số sao đánh giá phải từ 1 đến 5.", StatusCodes.Status400BadRequest);
        }

        var ctdh = await _db.ChiTietDonHangs
            .Include(c => c.DonHang).ThenInclude(d => d.KhachHang)
            .Include(c => c.DanhGiaSanPham)
            .FirstOrDefaultAsync(c => c.MaChiTietDonHang == req.MaChiTietDonHang, cancellationToken);

        if (ctdh == null)
        {
            throw new AppException("Không tìm thấy chi tiết đơn hàng.", StatusCodes.Status404NotFound);
        }

        if (ctdh.DonHang.MaKhachHang != khachHangId)
        {
            throw new AppException("Bạn không có quyền đánh giá chi tiết đơn hàng này.", StatusCodes.Status400BadRequest);
        }

        if (ctdh.DonHang.TrangThaiDonHang != TrangThaiDonHang.DaGiao)
        {
            throw new AppException("Chỉ được đánh giá khi đơn hàng đã giao.", StatusCodes.Status400BadRequest);
        }

        if (ctdh.DanhGiaSanPham != null)
        {
            throw new AppException("Chi tiết đơn hàng này đã được đánh giá.", StatusCodes.Status400BadRequest);
        }

        var danhGia = new DanhGiaSanPham
        {
            MaDanhGia = Guid.NewGuid(),
            MaSanPham = ctdh.MaSanPham,
            MaKhachHang = khachHangId,
            MaChiTietDonHang = req.MaChiTietDonHang,
            SoSao = req.SoSao,
            BinhLuan = req.BinhLuan?.Trim(),
            NgayTao = DateTime.Now
        };

        _db.DanhGiaSanPhams.Add(danhGia);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.GetBaseException() is SqlException { Number: >= 50000 } sqlEx)
        {
            throw new AppException(sqlEx.Message, StatusCodes.Status400BadRequest);
        }

        var saved = await _db.DanhGiaSanPhams
            .AsNoTracking()
            .Include(d => d.KhachHang).ThenInclude(k => k.NguoiDung)
            .FirstAsync(d => d.MaDanhGia == danhGia.MaDanhGia, cancellationToken);

        return _mapper.Map<DanhGiaSanPhamDto>(saved);
    }
}
