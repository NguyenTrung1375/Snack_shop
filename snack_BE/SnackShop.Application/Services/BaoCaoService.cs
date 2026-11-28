using System.Data;
using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using SnackShop.Application.Common;
using SnackShop.Application.DTOs.BaoCao;
using SnackShop.Application.Interfaces;
using SnackShop.Application.Services.Export;

namespace SnackShop.Application.Services;

public class BaoCaoService : IBaoCaoService
{
    private readonly IAppDbContext _db;

    public BaoCaoService(IAppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Helper: Mở kết nối Database ADO.NET thuần túy để thực thi truy vấn SQL trực tiếp
    /// </summary>
    private async Task<DbConnection> GetOpenConnectionAsync(CancellationToken cancellationToken)
    {
        var conn = _db.Database.GetDbConnection();
        if (conn.State != ConnectionState.Open)
        {
            await conn.OpenAsync(cancellationToken);
        }
        return conn;
    }

    private static DateTime ToUtcStartOfDay(DateTime d) => DateTime.SpecifyKind(d.Date, DateTimeKind.Utc);

    private static DateTime ToUtcEndOfDay(DateTime d) => DateTime.SpecifyKind(d.Date.AddDays(1).AddTicks(-1), DateTimeKind.Utc);

    private static void AddParameter(DbCommand cmd, string name, object value)
    {
        var p = cmd.CreateParameter();
        p.ParameterName = name;
        p.Value = value;
        cmd.Parameters.Add(p);
    }

    private static void AddPeriodParameters(DbCommand cmd, int nam, DateTime? tuNgay, DateTime? denNgay)
    {
        if (tuNgay.HasValue && denNgay.HasValue)
        {
            AddParameter(cmd, "@start", ToUtcStartOfDay(tuNgay.Value));
            AddParameter(cmd, "@end", ToUtcEndOfDay(denNgay.Value));
        }
        else
        {
            AddParameter(cmd, "@nam", nam);
        }
    }

    // =========================================================================
    // 1. DOANH THU THEO THÁNG (TRUY VẤN SQL THUẦN TÚY)
    // =========================================================================
    public async Task<List<DoanhThuTheoThangDto>> GetDoanhThuTheoThangAsync(int? nam, CancellationToken cancellationToken = default)
    {
        var conn = await GetOpenConnectionAsync(cancellationToken);
        using var cmd = conn.CreateCommand();

        string sql = @"
            SELECT 
                DATE_FORMAT(ngay_tao, '%Y-%m') AS thang,
                COUNT(0) AS so_don,
                COALESCE(SUM(tong_tien_thanh_toan), 0) AS doanh_thu
            FROM don_hang
            WHERE trang_thai_don_hang = 'da_giao' ";

        if (nam.HasValue)
        {
            sql += " AND YEAR(ngay_tao) = @nam ";
            AddParameter(cmd, "@nam", nam.Value);
        }

        sql += " GROUP BY DATE_FORMAT(ngay_tao, '%Y-%m') ORDER BY thang ASC;";
        cmd.CommandText = sql;

        var items = new List<DoanhThuTheoThangDto>();
        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            items.Add(new DoanhThuTheoThangDto
            {
                Thang = reader.GetString(reader.GetOrdinal("thang")),
                SoDon = reader.GetInt64(reader.GetOrdinal("so_don")),
                DoanhThu = reader.GetDecimal(reader.GetOrdinal("doanh_thu"))
            });
        }

        return items;
    }

    /// <summary>
    /// Thống kê Thu - Chi - Lợi nhuận và Tổng đơn theo 12 tháng trong năm hoặc theo khoảng ngày
    /// </summary>
    public async Task<ThuChiTheoThangDto> GetThuChiTheoThangAsync(
        int? nam = null,
        DateTime? tuNgay = null,
        DateTime? denNgay = null,
        CancellationToken cancellationToken = default)
    {
        var targetYear = nam ?? DateTime.UtcNow.Year;
        var conn = await GetOpenConnectionAsync(cancellationToken);

        // Trường hợp 1: Có lọc theo khoảng ngày tuNgay - denNgay
        if (tuNgay.HasValue && denNgay.HasValue)
        {
            var start = ToUtcStartOfDay(tuNgay.Value);
            var end = ToUtcEndOfDay(denNgay.Value);
            var totalDays = (denNgay.Value.Date - tuNgay.Value.Date).TotalDays;

            if (totalDays <= 31)
            {
                // Thống kê theo từng ngày trong kỳ
                var dailyDict = new Dictionary<string, ChiTietThuChiThangItemDto>();
                for (var d = tuNgay.Value.Date; d <= denNgay.Value.Date; d = d.AddDays(1))
                {
                    var key = d.ToString("yyyy-MM-dd");
                    dailyDict[key] = new ChiTietThuChiThangItemDto
                    {
                        Thang = d.Month,
                        NhanHienThi = d.ToString("dd/MM"),
                        NhanDayDu = d.ToString("dd/MM/yyyy")
                    };
                }

                await PopulateThuChiBucketsAsync(
                    conn,
                    dailyDict,
                    "ngay",
                    (r, idx) => r.GetString(idx),
                    @"
                        SELECT 
                            DATE_FORMAT(ngay_xuat_hoa_don, '%Y-%m-%d') AS ngay,
                            COALESCE(SUM(tong_tien), 0) AS thu
                        FROM hoa_don
                        WHERE ngay_xuat_hoa_don >= @start AND ngay_xuat_hoa_don <= @end
                        GROUP BY DATE_FORMAT(ngay_xuat_hoa_don, '%Y-%m-%d');",
                    @"
                        SELECT 
                            DATE_FORMAT(COALESCE(ngay_nhap_kho, ngay_tao), '%Y-%m-%d') AS ngay,
                            COALESCE(SUM(tong_tien), 0) AS chi
                        FROM don_nhap_hang
                        WHERE COALESCE(ngay_nhap_kho, ngay_tao) >= @start AND COALESCE(ngay_nhap_kho, ngay_tao) <= @end
                        GROUP BY DATE_FORMAT(COALESCE(ngay_nhap_kho, ngay_tao), '%Y-%m-%d');",
                    @"
                        SELECT 
                            DATE_FORMAT(ngay_tao, '%Y-%m-%d') AS ngay,
                            COUNT(0) AS so_don
                        FROM don_hang
                        WHERE trang_thai_don_hang = 'da_giao' AND ngay_tao >= @start AND ngay_tao <= @end
                        GROUP BY DATE_FORMAT(ngay_tao, '%Y-%m-%d');",
                    cmd =>
                    {
                        AddParameter(cmd, "@start", start);
                        AddParameter(cmd, "@end", end);
                    },
                    cancellationToken);

                return FinalizeThuChiTheoThang(tuNgay.Value.Year, start, end, dailyDict.Values.ToList());
            }

            // Thống kê theo tháng giữa tuNgay và denNgay
            var monthDict = new Dictionary<string, ChiTietThuChiThangItemDto>();
            var cur = new DateTime(tuNgay.Value.Year, tuNgay.Value.Month, 1);
            var endMonth = new DateTime(denNgay.Value.Year, denNgay.Value.Month, 1);
            while (cur <= endMonth)
            {
                var key = cur.ToString("yyyy-MM");
                monthDict[key] = new ChiTietThuChiThangItemDto
                {
                    Thang = cur.Month,
                    NhanHienThi = tuNgay.Value.Year == denNgay.Value.Year ? $"T{cur.Month}" : $"T{cur.Month}/{cur.Year % 100}",
                    NhanDayDu = $"Tháng {cur.Month}/{cur.Year}"
                };
                cur = cur.AddMonths(1);
            }

            await PopulateThuChiBucketsAsync(
                conn,
                monthDict,
                "thang_nam",
                (r, idx) => r.GetString(idx),
                @"
                    SELECT 
                        DATE_FORMAT(ngay_xuat_hoa_don, '%Y-%m') AS thang_nam,
                        COALESCE(SUM(tong_tien), 0) AS thu
                    FROM hoa_don
                    WHERE ngay_xuat_hoa_don >= @start AND ngay_xuat_hoa_don <= @end
                    GROUP BY DATE_FORMAT(ngay_xuat_hoa_don, '%Y-%m');",
                @"
                    SELECT 
                        DATE_FORMAT(COALESCE(ngay_nhap_kho, ngay_tao), '%Y-%m') AS thang_nam,
                        COALESCE(SUM(tong_tien), 0) AS chi
                    FROM don_nhap_hang
                    WHERE COALESCE(ngay_nhap_kho, ngay_tao) >= @start AND COALESCE(ngay_nhap_kho, ngay_tao) <= @end
                    GROUP BY DATE_FORMAT(COALESCE(ngay_nhap_kho, ngay_tao), '%Y-%m');",
                @"
                    SELECT 
                        DATE_FORMAT(ngay_tao, '%Y-%m') AS thang_nam,
                        COUNT(0) AS so_don
                    FROM don_hang
                    WHERE trang_thai_don_hang = 'da_giao' AND ngay_tao >= @start AND ngay_tao <= @end
                    GROUP BY DATE_FORMAT(ngay_tao, '%Y-%m');",
                cmd =>
                {
                    AddParameter(cmd, "@start", start);
                    AddParameter(cmd, "@end", end);
                },
                cancellationToken);

            return FinalizeThuChiTheoThang(tuNgay.Value.Year, start, end, monthDict.Values.ToList());
        }

        // Trường hợp 2: Theo năm (12 tháng cố định)
        var monthlyDict = new Dictionary<int, ChiTietThuChiThangItemDto>();
        for (int m = 1; m <= 12; m++)
        {
            monthlyDict[m] = new ChiTietThuChiThangItemDto
            {
                Thang = m,
                NhanHienThi = $"T{m}",
                NhanDayDu = $"Tháng {m}/{targetYear}"
            };
        }

        await PopulateThuChiBucketsAsync(
            conn,
            monthlyDict,
            "thang",
            (r, idx) => r.GetInt32(idx),
            @"
                SELECT 
                    MONTH(ngay_xuat_hoa_don) AS thang,
                    COALESCE(SUM(tong_tien), 0) AS thu
                FROM hoa_don
                WHERE YEAR(ngay_xuat_hoa_don) = @nam
                GROUP BY MONTH(ngay_xuat_hoa_don);",
            @"
                SELECT 
                    MONTH(COALESCE(ngay_nhap_kho, ngay_tao)) AS thang,
                    COALESCE(SUM(tong_tien), 0) AS chi
                FROM don_nhap_hang
                WHERE YEAR(COALESCE(ngay_nhap_kho, ngay_tao)) = @nam
                GROUP BY MONTH(COALESCE(ngay_nhap_kho, ngay_tao));",
            @"
                SELECT 
                    MONTH(ngay_tao) AS thang,
                    COUNT(0) AS so_don
                FROM don_hang
                WHERE trang_thai_don_hang = 'da_giao' AND YEAR(ngay_tao) = @nam
                GROUP BY MONTH(ngay_tao);",
            cmd => AddParameter(cmd, "@nam", targetYear),
            cancellationToken);

        return FinalizeThuChiTheoThang(targetYear, null, null, monthlyDict.Values.OrderBy(x => x.Thang).ToList());
    }

    private static async Task PopulateThuChiBucketsAsync<TKey>(
        DbConnection conn,
        Dictionary<TKey, ChiTietThuChiThangItemDto> buckets,
        string keyColumn,
        Func<DbDataReader, int, TKey> readKey,
        string thuSql,
        string chiSql,
        string donSql,
        Action<DbCommand> bindParameters,
        CancellationToken cancellationToken) where TKey : notnull
    {
        await ExecuteBucketQueryAsync(conn, thuSql, keyColumn, "thu", readKey, bindParameters,
            (key, reader, valIdx) =>
            {
                if (buckets.TryGetValue(key, out var item)) item.Thu = reader.GetDecimal(valIdx);
            },
            cancellationToken);

        await ExecuteBucketQueryAsync(conn, chiSql, keyColumn, "chi", readKey, bindParameters,
            (key, reader, valIdx) =>
            {
                if (buckets.TryGetValue(key, out var item)) item.Chi = reader.GetDecimal(valIdx);
            },
            cancellationToken);

        await ExecuteBucketQueryAsync(conn, donSql, keyColumn, "so_don", readKey, bindParameters,
            (key, reader, valIdx) =>
            {
                if (buckets.TryGetValue(key, out var item)) item.SoDon = reader.GetInt64(valIdx);
            },
            cancellationToken);
    }

    private static async Task ExecuteBucketQueryAsync<TKey>(
        DbConnection conn,
        string sql,
        string keyColumn,
        string valueColumn,
        Func<DbDataReader, int, TKey> readKey,
        Action<DbCommand> bindParameters,
        Action<TKey, DbDataReader, int> applyValue,
        CancellationToken cancellationToken)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        bindParameters(cmd);

        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        var keyOrd = reader.GetOrdinal(keyColumn);
        var valOrd = reader.GetOrdinal(valueColumn);
        while (await reader.ReadAsync(cancellationToken))
        {
            applyValue(readKey(reader, keyOrd), reader, valOrd);
        }
    }

    private static ThuChiTheoThangDto FinalizeThuChiTheoThang(
        int nam,
        DateTime? tuNgay,
        DateTime? denNgay,
        List<ChiTietThuChiThangItemDto> items)
    {
        decimal totalThu = 0;
        decimal totalChi = 0;
        long totalDon = 0;

        foreach (var item in items)
        {
            item.LoiNhuan = item.Thu - item.Chi;
            totalThu += item.Thu;
            totalChi += item.Chi;
            totalDon += item.SoDon;
        }

        return new ThuChiTheoThangDto
        {
            Nam = nam,
            TuNgay = tuNgay,
            DenNgay = denNgay,
            TongThu = totalThu,
            TongChi = totalChi,
            LoiNhuan = totalThu - totalChi,
            TongDon = totalDon,
            ChiTiet = items
        };
    }

    // =========================================================================
    // 2. SẢN PHẨM BÁN CHẠY NHẤT (TRUY VẤN SQL THUẦN TÚY)
    // =========================================================================
    public async Task<PagedResult<SanPhamBanChayDto>> GetSanPhamBanChayAsync(DateTime? tuNgay = null, DateTime? denNgay = null, int page = 1, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var pageIndex = page > 0 ? page : 1;
        var size = pageSize > 0 ? pageSize : 20;
        var offset = (pageIndex - 1) * size;

        var conn = await GetOpenConnectionAsync(cancellationToken);

        string whereClause = " WHERE dh.trang_thai_don_hang <> 'da_huy' ";
        if (tuNgay.HasValue) whereClause += " AND dh.ngay_tao >= @start ";
        if (denNgay.HasValue) whereClause += " AND dh.ngay_tao <= @end ";

        // SQL đếm tổng số sản phẩm đã phát sinh doanh số
        using var countCmd = conn.CreateCommand();
        countCmd.CommandText = $@"
            SELECT COUNT(DISTINCT ct.ma_san_pham) 
            FROM chi_tiet_don_hang ct
            INNER JOIN don_hang dh ON dh.ma_don_hang = ct.ma_don_hang
            {whereClause};";

        if (tuNgay.HasValue) AddParameter(countCmd, "@start", ToUtcStartOfDay(tuNgay.Value));
        if (denNgay.HasValue) AddParameter(countCmd, "@end", ToUtcEndOfDay(denNgay.Value));

        var totalObj = await countCmd.ExecuteScalarAsync(cancellationToken);
        int total = Convert.ToInt32(totalObj ?? 0);

        // SQL phân trang lấy top sản phẩm bán chạy nhất
        using var cmd = conn.CreateCommand();
        cmd.CommandText = $@"
            SELECT 
                sp.ma_san_pham,
                sp.ten_san_pham,
                CAST(COALESCE(SUM(ct.so_luong), 0) AS SIGNED) AS tong_so_luong_ban,
                COALESCE(SUM(ct.thanh_tien), 0) AS tong_doanh_thu
            FROM chi_tiet_don_hang ct
            INNER JOIN don_hang dh ON dh.ma_don_hang = ct.ma_don_hang
            INNER JOIN san_pham sp ON sp.ma_san_pham = ct.ma_san_pham
            {whereClause}
            GROUP BY sp.ma_san_pham, sp.ten_san_pham
            ORDER BY tong_so_luong_ban DESC
            LIMIT @size OFFSET @offset;";

        if (tuNgay.HasValue) AddParameter(cmd, "@start", ToUtcStartOfDay(tuNgay.Value));
        if (denNgay.HasValue) AddParameter(cmd, "@end", ToUtcEndOfDay(denNgay.Value));
        AddParameter(cmd, "@size", size);
        AddParameter(cmd, "@offset", offset);

        var items = new List<SanPhamBanChayDto>();
        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            items.Add(new SanPhamBanChayDto
            {
                MaSanPham = Guid.Parse(reader.GetString(reader.GetOrdinal("ma_san_pham"))),
                TenSanPham = reader.GetString(reader.GetOrdinal("ten_san_pham")),
                TongSoLuongBan = reader.GetInt64(reader.GetOrdinal("tong_so_luong_ban")),
                TongDoanhThu = reader.GetDecimal(reader.GetOrdinal("tong_doanh_thu"))
            });
        }

        return new PagedResult<SanPhamBanChayDto>(items, total, pageIndex, size);
    }

    /// <summary>
    /// Top khách hàng chi tiêu nhiều nhất theo khoảng thời gian (top <= 0 để lấy toàn bộ danh sách)
    /// </summary>
    public async Task<List<TopKhachHangDto>> GetTopKhachHangAsync(DateTime? tuNgay = null, DateTime? denNgay = null, int top = 10, CancellationToken cancellationToken = default)
    {
        var conn = await GetOpenConnectionAsync(cancellationToken);
        using var cmd = conn.CreateCommand();

        string sql = @"
            SELECT 
                d.ma_khach_hang,
                COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u.ho_lot,''), ' ', COALESCE(u.ten,''))), ''), 
                         d.ten_nguoi_nhan, 'Khách hàng') AS ten_khach_hang,
                COALESCE(u.so_dien_thoai, d.sdt_nguoi_nhan) AS so_dien_thoai,
                COUNT(DISTINCT h.ma_hoa_don) AS so_hoa_don,
                COALESCE(SUM(h.tong_tien), 0) AS tong_chi_tieu
            FROM hoa_don h
            INNER JOIN don_hang d ON h.ma_don_hang = d.ma_don_hang
            LEFT JOIN khach_hang k ON d.ma_khach_hang = k.ma_nguoi_dung
            LEFT JOIN nguoi_dung u ON k.ma_nguoi_dung = u.ma_nguoi_dung
            WHERE 1=1 ";

        if (tuNgay.HasValue)
        {
            sql += " AND h.ngay_xuat_hoa_don >= @start ";
            AddParameter(cmd, "@start", ToUtcStartOfDay(tuNgay.Value));
        }

        if (denNgay.HasValue)
        {
            sql += " AND h.ngay_xuat_hoa_don <= @end ";
            AddParameter(cmd, "@end", ToUtcEndOfDay(denNgay.Value));
        }

        sql += @"
            GROUP BY d.ma_khach_hang, u.ho_lot, u.ten, d.ten_nguoi_nhan, u.so_dien_thoai, d.sdt_nguoi_nhan
            ORDER BY tong_chi_tieu DESC";

        if (top > 0)
        {
            sql += " LIMIT @limit";
            AddParameter(cmd, "@limit", top);
        }

        sql += ";";

        cmd.CommandText = sql;

        var list = new List<TopKhachHangDto>();
        int rank = 1;
        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            string maKhStr = reader.IsDBNull(reader.GetOrdinal("ma_khach_hang")) ? Guid.NewGuid().ToString() : reader.GetString(reader.GetOrdinal("ma_khach_hang"));
            list.Add(new TopKhachHangDto
            {
                Hang = rank++,
                MaKhachHang = Guid.TryParse(maKhStr, out var g) ? g : Guid.Empty,
                TenKhachHang = reader.GetString(reader.GetOrdinal("ten_khach_hang")),
                SoDienThoai = reader.IsDBNull(reader.GetOrdinal("so_dien_thoai")) ? null : reader.GetString(reader.GetOrdinal("so_dien_thoai")),
                SoHoaDon = Convert.ToInt32(reader.GetInt64(reader.GetOrdinal("so_hoa_don"))),
                TongChiTieu = reader.GetDecimal(reader.GetOrdinal("tong_chi_tieu"))
            });
        }

        return list;
    }

    // =========================================================================
    // 3. THỐNG KÊ TỔNG TIỀN HÓA ĐƠN THEO KHOẢNG NGÀY (TRUY VẤN SQL THUẦN TÚY)
    // =========================================================================
    public async Task<ThongKeTheoKhoangNgayDto> GetThongKeTheoKhoangNgayAsync(DateTime tuNgay, DateTime denNgay, CancellationToken cancellationToken = default)
    {
        var start = ToUtcStartOfDay(tuNgay);
        var end = ToUtcEndOfDay(denNgay);

        var conn = await GetOpenConnectionAsync(cancellationToken);

        // 1. Gom nhóm doanh thu theo từng ngày trong khoảng để vẽ biểu đồ
        using var cmdDaily = conn.CreateCommand();
        cmdDaily.CommandText = @"
            SELECT 
                DATE_FORMAT(ngay_xuat_hoa_don, '%Y-%m-%d') AS ngay,
                COUNT(0) AS so_hoa_don,
                COALESCE(SUM(tong_tien), 0) AS doanh_thu
            FROM hoa_don
            WHERE ngay_xuat_hoa_don >= @start AND ngay_xuat_hoa_don <= @end
            GROUP BY DATE_FORMAT(ngay_xuat_hoa_don, '%Y-%m-%d')
            ORDER BY ngay ASC;";
        AddParameter(cmdDaily, "@start", start);
        AddParameter(cmdDaily, "@end", end);

        var dailyList = new List<DoanhThuTheoNgayItemDto>();
        using (var readerDaily = await cmdDaily.ExecuteReaderAsync(cancellationToken))
        {
            while (await readerDaily.ReadAsync(cancellationToken))
            {
                dailyList.Add(new DoanhThuTheoNgayItemDto
                {
                    Ngay = readerDaily.GetString(readerDaily.GetOrdinal("ngay")),
                    SoHoaDon = Convert.ToInt32(readerDaily.GetInt64(readerDaily.GetOrdinal("so_hoa_don"))),
                    DoanhThu = readerDaily.GetDecimal(readerDaily.GetOrdinal("doanh_thu"))
                });
            }
        }

        // 2. Chi tiết từng hóa đơn
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"
            SELECT 
                h.ma_hoa_don,
                h.so_hoa_don,
                COALESCE(d.ma_code, 'N/A') AS ma_code_don_hang,
                COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u_kh.ho_lot, ''), ' ', COALESCE(u_kh.ten, ''))), ''), d.ten_nguoi_nhan, 'Khách hàng') AS ten_khach_hang,
                COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u_nv.ho_lot, ''), ' ', COALESCE(u_nv.ten, ''))), ''), 'Tự động (Hệ thống)') AS ten_nhan_vien,
                h.tong_tien,
                h.ngay_xuat_hoa_don
            FROM hoa_don h
            INNER JOIN don_hang d ON h.ma_don_hang = d.ma_don_hang
            LEFT JOIN khach_hang k ON d.ma_khach_hang = k.ma_nguoi_dung
            LEFT JOIN nguoi_dung u_kh ON k.ma_nguoi_dung = u_kh.ma_nguoi_dung
            LEFT JOIN nhan_vien nv ON h.ma_nhan_vien = nv.ma_nguoi_dung
            LEFT JOIN nguoi_dung u_nv ON nv.ma_nguoi_dung = u_nv.ma_nguoi_dung
            WHERE h.ngay_xuat_hoa_don >= @start AND h.ngay_xuat_hoa_don <= @end
            ORDER BY h.ngay_xuat_hoa_don DESC;";

        AddParameter(cmd, "@start", start);
        AddParameter(cmd, "@end", end);

        var list = new List<HoaDonThongKeItemDto>();
        decimal grandTotal = 0;

        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            var total = reader.GetDecimal(reader.GetOrdinal("tong_tien"));
            grandTotal += total;

            list.Add(new HoaDonThongKeItemDto
            {
                MaHoaDon = Guid.Parse(reader.GetString(reader.GetOrdinal("ma_hoa_don"))),
                SoHoaDon = reader.GetString(reader.GetOrdinal("so_hoa_don")),
                MaCodeDonHang = reader.GetString(reader.GetOrdinal("ma_code_don_hang")),
                TenKhachHang = reader.GetString(reader.GetOrdinal("ten_khach_hang")),
                TenNhanVien = reader.GetString(reader.GetOrdinal("ten_nhan_vien")),
                TongTien = total,
                NgayXuatHoaDon = reader.GetDateTime(reader.GetOrdinal("ngay_xuat_hoa_don"))
            });
        }

        return new ThongKeTheoKhoangNgayDto
        {
            TuNgay = start,
            DenNgay = end,
            TongSoHoaDon = list.Count,
            TongDoanhThu = grandTotal,
            DoanhThuTheoNgay = dailyList,
            DanhSachHoaDon = list
        };
    }

    // =========================================================================
    // 4. THỐNG KÊ THU - CHI - LỢI NHUẬN THEO QUÝ & NĂM (TRUY VẤN SQL THUẦN TÚY)
    // =========================================================================
    public async Task<ThongKeThuChiLoiNhuanDto> GetThuChiLoiNhuanTheoQuyAsync(int nam, DateTime? tuNgay = null, DateTime? denNgay = null, CancellationToken cancellationToken = default)
    {
        var conn = await GetOpenConnectionAsync(cancellationToken);
        var hasRange = tuNgay.HasValue && denNgay.HasValue;

        // 1. Câu truy vấn SQL lấy tổng thu Hóa đơn (Thu) theo từng Quý trong năm hoặc khoảng ngày
        using var cmdThu = conn.CreateCommand();
        var thuFilter = hasRange
            ? "ngay_xuat_hoa_don >= @start AND ngay_xuat_hoa_don <= @end"
            : "YEAR(ngay_xuat_hoa_don) = @nam";
        cmdThu.CommandText = $@"
            SELECT 
                QUARTER(ngay_xuat_hoa_don) AS quy,
                COALESCE(SUM(tong_tien), 0) AS tong_thu
            FROM hoa_don
            WHERE {thuFilter}
            GROUP BY QUARTER(ngay_xuat_hoa_don);";
        AddPeriodParameters(cmdThu, nam, tuNgay, denNgay);

        var (thuQ1, thuQ2, thuQ3, thuQ4) = await ReadQuarterTotalsAsync(cmdThu, "tong_thu", cancellationToken);
        decimal thuTC = thuQ1 + thuQ2 + thuQ3 + thuQ4;

        // 2. Câu truy vấn SQL lấy tổng chi Phiếu nhập hàng (Chi) theo từng Quý trong năm hoặc khoảng ngày
        using var cmdChi = conn.CreateCommand();
        var chiFilter = hasRange
            ? "COALESCE(ngay_nhap_kho, ngay_tao) >= @start AND COALESCE(ngay_nhap_kho, ngay_tao) <= @end"
            : "YEAR(COALESCE(ngay_nhap_kho, ngay_tao)) = @nam";
        cmdChi.CommandText = $@"
            SELECT 
                QUARTER(COALESCE(ngay_nhap_kho, ngay_tao)) AS quy,
                COALESCE(SUM(tong_tien), 0) AS tong_chi
            FROM don_nhap_hang
            WHERE {chiFilter}
            GROUP BY QUARTER(COALESCE(ngay_nhap_kho, ngay_tao));";
        AddPeriodParameters(cmdChi, nam, tuNgay, denNgay);

        var (chiQ1, chiQ2, chiQ3, chiQ4) = await ReadQuarterTotalsAsync(cmdChi, "tong_chi", cancellationToken);
        decimal chiTC = chiQ1 + chiQ2 + chiQ3 + chiQ4;

        return new ThongKeThuChiLoiNhuanDto
        {
            Nam = nam,
            Rows = new List<ChiTieuThuChiRowDto>
            {
                new()
                {
                    ChiTieu = "HĐ (Tổng thu)",
                    MaChiTieu = "tong_thu",
                    Q1 = thuQ1,
                    Q2 = thuQ2,
                    Q3 = thuQ3,
                    Q4 = thuQ4,
                    TongCong = thuTC
                },
                new()
                {
                    ChiTieu = "PNH (Tổng chi)",
                    MaChiTieu = "tong_chi",
                    Q1 = chiQ1,
                    Q2 = chiQ2,
                    Q3 = chiQ3,
                    Q4 = chiQ4,
                    TongCong = chiTC
                },
                new()
                {
                    ChiTieu = "Lợi nhuận (Thu - Chi)",
                    MaChiTieu = "loi_nhuan",
                    Q1 = thuQ1 - chiQ1,
                    Q2 = thuQ2 - chiQ2,
                    Q3 = thuQ3 - chiQ3,
                    Q4 = thuQ4 - chiQ4,
                    TongCong = thuTC - chiTC
                }
            }
        };
    }

    private static async Task<(decimal Q1, decimal Q2, decimal Q3, decimal Q4)> ReadQuarterTotalsAsync(
        DbCommand cmd,
        string valueColumn,
        CancellationToken cancellationToken)
    {
        decimal q1 = 0, q2 = 0, q3 = 0, q4 = 0;
        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        var quyOrd = reader.GetOrdinal("quy");
        var valOrd = reader.GetOrdinal(valueColumn);
        while (await reader.ReadAsync(cancellationToken))
        {
            int q = reader.GetInt32(quyOrd);
            decimal val = reader.GetDecimal(valOrd);
            switch (q)
            {
                case 1: q1 = val; break;
                case 2: q2 = val; break;
                case 3: q3 = val; break;
                case 4: q4 = val; break;
            }
        }
        return (q1, q2, q3, q4);
    }

    // =========================================================================
    // 5. THỐNG KÊ DOANH THU THEO NHÂN VIÊN QUA CÁC NĂM (TRUY VẤN SQL THUẦN TÚY)
    // =========================================================================
    public Task<ThongKeDoiTuongTheoNamDto> GetDoanhThuTheoNhanVienAsync(List<int>? danhSachNam = null, CancellationToken cancellationToken = default)
    {
        const string sql = @"
            SELECT 
                nv.ma_nguoi_dung AS ma_nhan_vien,
                TRIM(CONCAT(COALESCE(u.ho_lot, ''), ' ', COALESCE(u.ten, ''))) AS ten_nhan_vien,
                YEAR(h.ngay_xuat_hoa_don) AS nam,
                COALESCE(SUM(h.tong_tien), 0) AS doanh_thu
            FROM nhan_vien nv
            INNER JOIN nguoi_dung u ON nv.ma_nguoi_dung = u.ma_nguoi_dung
            LEFT JOIN hoa_don h ON nv.ma_nguoi_dung = h.ma_nhan_vien
            GROUP BY nv.ma_nguoi_dung, u.ho_lot, u.ten, YEAR(h.ngay_xuat_hoa_don);";

        return GetDoanhThuTheoDoiTuongAsync(sql, "ma_nhan_vien", "ten_nhan_vien", "NV", "nhan_vien", danhSachNam, cancellationToken);
    }

    // =========================================================================
    // 5b. THỐNG KÊ TIỀN HÓA ĐƠN CỦA NHÂN VIÊN THEO QUÝ & NĂM (CÓ LỌC NGÀY)
    // =========================================================================
    public async Task<ThongKeNhanVienTheoQuyDto> GetDoanhThuNhanVienTheoQuyAsync(
        int nam,
        DateTime? tuNgay = null,
        DateTime? denNgay = null,
        CancellationToken cancellationToken = default)
    {
        var conn = await GetOpenConnectionAsync(cancellationToken);
        using var cmd = conn.CreateCommand();

        DateTime? start = null;
        DateTime? end = null;
        string joinCondition;

        if (tuNgay.HasValue && denNgay.HasValue)
        {
            start = ToUtcStartOfDay(tuNgay.Value);
            end = ToUtcEndOfDay(denNgay.Value);
            joinCondition = "h.ngay_xuat_hoa_don >= @start AND h.ngay_xuat_hoa_don <= @end";
        }
        else
        {
            joinCondition = "YEAR(h.ngay_xuat_hoa_don) = @nam";
        }
        AddPeriodParameters(cmd, nam, tuNgay, denNgay);

        cmd.CommandText = $@"
            SELECT 
                nv.ma_nguoi_dung AS ma_nhan_vien,
                COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u.ho_lot, ''), ' ', COALESCE(u.ten, ''))), ''), 'Nhân viên') AS ten_nhan_vien,
                QUARTER(h.ngay_xuat_hoa_don) AS quy,
                COALESCE(SUM(h.tong_tien), 0) AS doanh_thu
            FROM nhan_vien nv
            INNER JOIN nguoi_dung u ON nv.ma_nguoi_dung = u.ma_nguoi_dung
            LEFT JOIN hoa_don h ON nv.ma_nguoi_dung = h.ma_nhan_vien AND {joinCondition}
            GROUP BY nv.ma_nguoi_dung, u.ho_lot, u.ten, QUARTER(h.ngay_xuat_hoa_don);";

        var tempDict = new Dictionary<string, (string Ten, decimal Q1, decimal Q2, decimal Q3, decimal Q4)>();

        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            string maNv = reader.GetString(reader.GetOrdinal("ma_nhan_vien"));
            string tenNv = reader.GetString(reader.GetOrdinal("ten_nhan_vien"));
            int? quy = reader.IsDBNull(reader.GetOrdinal("quy")) ? null : reader.GetInt32(reader.GetOrdinal("quy"));
            decimal rev = reader.GetDecimal(reader.GetOrdinal("doanh_thu"));

            if (!tempDict.ContainsKey(maNv))
            {
                tempDict[maNv] = (tenNv, 0, 0, 0, 0);
            }

            if (quy.HasValue)
            {
                var curr = tempDict[maNv];
                if (quy.Value == 1) curr.Q1 += rev;
                else if (quy.Value == 2) curr.Q2 += rev;
                else if (quy.Value == 3) curr.Q3 += rev;
                else if (quy.Value == 4) curr.Q4 += rev;
                tempDict[maNv] = curr;
            }
        }

        var rows = new List<NhanVienQuyRowDto>();
        foreach (var kvp in tempDict)
        {
            decimal total = kvp.Value.Q1 + kvp.Value.Q2 + kvp.Value.Q3 + kvp.Value.Q4;
            rows.Add(new NhanVienQuyRowDto
            {
                MaNhanVien = Guid.TryParse(kvp.Key, out var g) ? g : null,
                TenNhanVien = kvp.Value.Ten,
                Q1 = kvp.Value.Q1,
                Q2 = kvp.Value.Q2,
                Q3 = kvp.Value.Q3,
                Q4 = kvp.Value.Q4,
                TongCong = total
            });
        }

        rows = rows.OrderByDescending(r => r.TongCong).ThenBy(r => r.TenNhanVien).ToList();
        for (int i = 0; i < rows.Count; i++)
        {
            rows[i].MaDinhDanh = $"NV{(i + 1):D2}";
        }

        var tcRow = new NhanVienQuyRowDto
        {
            MaNhanVien = null,
            MaDinhDanh = "TC",
            TenNhanVien = "Tổng cộng (TC)",
            Q1 = rows.Sum(r => r.Q1),
            Q2 = rows.Sum(r => r.Q2),
            Q3 = rows.Sum(r => r.Q3),
            Q4 = rows.Sum(r => r.Q4),
            TongCong = rows.Sum(r => r.TongCong)
        };

        return new ThongKeNhanVienTheoQuyDto
        {
            Nam = nam,
            TuNgay = start,
            DenNgay = end,
            Items = rows,
            TongCongToanBo = tcRow
        };
    }

    // =========================================================================
    // 6. THỐNG KÊ DOANH THU THEO KHÁCH HÀNG QUA CÁC NĂM (TRUY VẤN SQL THUẦN TÚY)
    // =========================================================================
    public Task<ThongKeDoiTuongTheoNamDto> GetDoanhThuTheoKhachHangAsync(List<int>? danhSachNam = null, CancellationToken cancellationToken = default)
    {
        // SQL: Gom theo đúng ID khách hàng (d.ma_khach_hang) và lấy tên mới nhất
        const string sql = @"
            SELECT 
                d.ma_khach_hang,
                COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u.ho_lot, ''), ' ', COALESCE(u.ten, ''))), ''), d.ten_nguoi_nhan, 'Khách hàng') AS ten_khach_hang,
                YEAR(h.ngay_xuat_hoa_don) AS nam,
                COALESCE(SUM(h.tong_tien), 0) AS doanh_thu
            FROM hoa_don h
            INNER JOIN don_hang d ON h.ma_don_hang = d.ma_don_hang
            LEFT JOIN khach_hang k ON d.ma_khach_hang = k.ma_nguoi_dung
            LEFT JOIN nguoi_dung u ON k.ma_nguoi_dung = u.ma_nguoi_dung
            GROUP BY d.ma_khach_hang, u.ho_lot, u.ten, d.ten_nguoi_nhan, YEAR(h.ngay_xuat_hoa_don);";

        return GetDoanhThuTheoDoiTuongAsync(sql, "ma_khach_hang", "ten_khach_hang", "KH", "khach_hang", danhSachNam, cancellationToken);
    }

    private async Task<ThongKeDoiTuongTheoNamDto> GetDoanhThuTheoDoiTuongAsync(
        string sql,
        string idColumn,
        string nameColumn,
        string idPrefix,
        string loaiDoiTuong,
        List<int>? danhSachNam,
        CancellationToken cancellationToken)
    {
        var years = danhSachNam is { Count: > 0 } ? danhSachNam : new List<int> { 2024, 2025, 2026 };
        years.Sort();

        var conn = await GetOpenConnectionAsync(cancellationToken);
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;

        var tempRows = new Dictionary<string, (string Ten, Dictionary<string, decimal> TheoNam)>();

        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        var idOrd = reader.GetOrdinal(idColumn);
        var nameOrd = reader.GetOrdinal(nameColumn);
        var namOrd = reader.GetOrdinal("nam");
        var revOrd = reader.GetOrdinal("doanh_thu");

        while (await reader.ReadAsync(cancellationToken))
        {
            string ma = reader.GetString(idOrd);
            string ten = reader.GetString(nameOrd);
            int? nam = reader.IsDBNull(namOrd) ? null : reader.GetInt32(namOrd);
            decimal rev = reader.GetDecimal(revOrd);

            if (!tempRows.ContainsKey(ma))
            {
                var theoNam = new Dictionary<string, decimal>();
                foreach (var y in years) theoNam[y.ToString()] = 0;
                tempRows[ma] = (ten, theoNam);
            }

            if (nam.HasValue && tempRows[ma].TheoNam.ContainsKey(nam.Value.ToString()))
            {
                tempRows[ma].TheoNam[nam.Value.ToString()] = rev;
            }
        }

        var rows = tempRows
            .Select(kvp => new DoiTuongDoanhThuRowDto
            {
                MaDoiTuong = Guid.Parse(kvp.Key),
                TenDoiTuong = kvp.Value.Ten,
                DoanhThuTheoNam = kvp.Value.TheoNam,
                TongCong = kvp.Value.TheoNam.Values.Sum()
            })
            .OrderByDescending(r => r.TongCong)
            .ToList();

        for (int i = 0; i < rows.Count; i++)
        {
            rows[i].MaDinhDanh = $"{idPrefix}{(i + 1):D2}";
        }

        var tcRow = new DoiTuongDoanhThuRowDto
        {
            MaDoiTuong = Guid.Empty,
            TenDoiTuong = "Tổng cộng (TC)",
            MaDinhDanh = "TC",
            DoanhThuTheoNam = new Dictionary<string, decimal>()
        };
        decimal grandTotal = 0;
        foreach (var y in years)
        {
            decimal sumYear = rows.Sum(r => r.DoanhThuTheoNam.GetValueOrDefault(y.ToString(), 0));
            tcRow.DoanhThuTheoNam[y.ToString()] = sumYear;
            grandTotal += sumYear;
        }
        tcRow.TongCong = grandTotal;

        return new ThongKeDoiTuongTheoNamDto
        {
            LoaiDoiTuong = loaiDoiTuong,
            DanhSachNam = years,
            Items = rows,
            TongCongToanBo = tcRow
        };
    }

    // =========================================================================
    // 7. THỐNG KÊ DOANH THU SẢN PHẨM THEO QUÝ (TRUY VẤN SQL THUẦN TÚY)
    // =========================================================================
    public async Task<ThongKeSanPhamTheoQuyDto> GetDoanhThuSanPhamTheoQuyAsync(int nam, CancellationToken cancellationToken = default)
    {
        var conn = await GetOpenConnectionAsync(cancellationToken);
        using var cmd = conn.CreateCommand();

        // SQL: Gom doanh thu từng món ăn vặt theo từng Quý trong năm
        cmd.CommandText = @"
            SELECT 
                sp.ma_san_pham,
                sp.ten_san_pham,
                QUARTER(h.ngay_xuat_hoa_don) AS quy,
                COALESCE(SUM(ct.thanh_tien), 0) AS doanh_thu
            FROM chi_tiet_don_hang ct
            INNER JOIN don_hang d ON ct.ma_don_hang = d.ma_don_hang
            INNER JOIN hoa_don h ON d.ma_don_hang = h.ma_don_hang
            INNER JOIN san_pham sp ON ct.ma_san_pham = sp.ma_san_pham
            WHERE YEAR(h.ngay_xuat_hoa_don) = @nam
            GROUP BY sp.ma_san_pham, sp.ten_san_pham, QUARTER(h.ngay_xuat_hoa_don)
            ORDER BY sp.ten_san_pham ASC;";

        AddParameter(cmd, "@nam", nam);

        var tempDict = new Dictionary<string, (string Ten, decimal Q1, decimal Q2, decimal Q3, decimal Q4)>();

        using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            string maSp = reader.GetString(reader.GetOrdinal("ma_san_pham"));
            string tenSp = reader.GetString(reader.GetOrdinal("ten_san_pham"));
            int quy = reader.GetInt32(reader.GetOrdinal("quy"));
            decimal rev = reader.GetDecimal(reader.GetOrdinal("doanh_thu"));

            if (!tempDict.ContainsKey(maSp))
            {
                tempDict[maSp] = (tenSp, 0, 0, 0, 0);
            }

            var curr = tempDict[maSp];
            if (quy == 1) curr.Q1 = rev;
            else if (quy == 2) curr.Q2 = rev;
            else if (quy == 3) curr.Q3 = rev;
            else if (quy == 4) curr.Q4 = rev;
            tempDict[maSp] = curr;
        }

        var rows = new List<SanPhamQuyRowDto>();
        foreach (var kvp in tempDict)
        {
            decimal total = kvp.Value.Q1 + kvp.Value.Q2 + kvp.Value.Q3 + kvp.Value.Q4;
            rows.Add(new SanPhamQuyRowDto
            {
                MaSanPham = Guid.Parse(kvp.Key),
                TenSanPham = kvp.Value.Ten,
                Q1 = kvp.Value.Q1,
                Q2 = kvp.Value.Q2,
                Q3 = kvp.Value.Q3,
                Q4 = kvp.Value.Q4,
                TongCong = total
            });
        }

        // Sắp xếp món có doanh thu cao lên trước
        rows = rows.OrderByDescending(r => r.TongCong).ToList();

        // Dòng Tổng cộng toàn bộ (TC)
        var tcRow = new SanPhamQuyRowDto
        {
            MaSanPham = null,
            TenSanPham = "Tổng cộng (TC)",
            Q1 = rows.Sum(r => r.Q1),
            Q2 = rows.Sum(r => r.Q2),
            Q3 = rows.Sum(r => r.Q3),
            Q4 = rows.Sum(r => r.Q4),
            TongCong = rows.Sum(r => r.TongCong)
        };

        return new ThongKeSanPhamTheoQuyDto
        {
            Nam = nam,
            Items = rows,
            TongCongToanBo = tcRow
        };
    }

    // =========================================================================
    // 8. XUẤT BÁO CÁO RA FILE EXCEL (.XLSX) & PDF (.PDF)
    // =========================================================================
    private sealed record ReportExportData(
        int TargetYear,
        DateTime Start,
        DateTime End,
        ThongKeThuChiLoiNhuanDto? ThuChiData,
        ThongKeTheoKhoangNgayDto? KhoangNgayData,
        ThongKeDoiTuongTheoNamDto? NvData,
        ThongKeDoiTuongTheoNamDto? KhData,
        ThongKeSanPhamTheoQuyDto? SpQuyData,
        List<DoanhThuTheoThangDto>? ThangData,
        List<SanPhamBanChayDto>? TopSpData,
        List<TopKhachHangDto>? TopKhData,
        ThuChiTheoThangDto? ThuChiThangData,
        ThongKeNhanVienTheoQuyDto? NvQuyData);

    private async Task<ReportExportData> LoadExportDataAsync(
        string? loaiBaoCao,
        int? nam,
        DateTime? tuNgay,
        DateTime? denNgay,
        CancellationToken cancellationToken)
    {
        var targetYear = nam ?? DateTime.UtcNow.Year;
        var start = tuNgay ?? new DateTime(targetYear, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var end = denNgay ?? DateTime.UtcNow;

        ThongKeThuChiLoiNhuanDto? thuChiData = null;
        ThongKeTheoKhoangNgayDto? khoangNgayData = null;
        ThongKeDoiTuongTheoNamDto? nvData = null;
        ThongKeDoiTuongTheoNamDto? khData = null;
        ThongKeSanPhamTheoQuyDto? spQuyData = null;
        List<DoanhThuTheoThangDto>? thangData = null;
        List<SanPhamBanChayDto>? topSpData = null;
        List<TopKhachHangDto>? topKhData = null;
        ThuChiTheoThangDto? thuChiThangData = null;
        ThongKeNhanVienTheoQuyDto? nvQuyData = null;

        var isAll = string.IsNullOrEmpty(loaiBaoCao) || loaiBaoCao.Equals("all", StringComparison.OrdinalIgnoreCase);

        if (isAll || loaiBaoCao!.Equals("profit-quarter", StringComparison.OrdinalIgnoreCase))
            thuChiData = await GetThuChiLoiNhuanTheoQuyAsync(targetYear, start, end, cancellationToken);

        if (isAll || loaiBaoCao!.Equals("date-range", StringComparison.OrdinalIgnoreCase))
            khoangNgayData = await GetThongKeTheoKhoangNgayAsync(start, end, cancellationToken);

        if (isAll || loaiBaoCao!.Equals("employee", StringComparison.OrdinalIgnoreCase) || loaiBaoCao.Equals("nhan_vien", StringComparison.OrdinalIgnoreCase))
            nvData = await GetDoanhThuTheoNhanVienAsync(null, cancellationToken);

        if (isAll || loaiBaoCao!.Equals("employee-quarter", StringComparison.OrdinalIgnoreCase))
            nvQuyData = await GetDoanhThuNhanVienTheoQuyAsync(targetYear, start, end, cancellationToken);

        if (isAll || loaiBaoCao!.Equals("customer", StringComparison.OrdinalIgnoreCase) || loaiBaoCao.Equals("khach_hang", StringComparison.OrdinalIgnoreCase) || loaiBaoCao.Equals("top-customer", StringComparison.OrdinalIgnoreCase))
        {
            topKhData = await GetTopKhachHangAsync(start, end, 10, cancellationToken);
            khData = await GetDoanhThuTheoKhachHangAsync(null, cancellationToken);
        }

        if (isAll || loaiBaoCao!.Equals("top-products", StringComparison.OrdinalIgnoreCase) || loaiBaoCao.Equals("san-pham-ban-chay", StringComparison.OrdinalIgnoreCase) || loaiBaoCao.Equals("overview-month", StringComparison.OrdinalIgnoreCase))
        {
            var pagedTop = await GetSanPhamBanChayAsync(start, end, 1, 100, cancellationToken);
            topSpData = pagedTop.Items.ToList();
        }

        if (isAll || loaiBaoCao!.Equals("product-quarter", StringComparison.OrdinalIgnoreCase))
            spQuyData = await GetDoanhThuSanPhamTheoQuyAsync(targetYear, cancellationToken);

        if (isAll || loaiBaoCao!.Equals("thu-chi-thang", StringComparison.OrdinalIgnoreCase) || loaiBaoCao.Equals("overview-month", StringComparison.OrdinalIgnoreCase))
        {
            thuChiThangData = await GetThuChiTheoThangAsync(targetYear, start, end, cancellationToken);
            thangData = await GetDoanhThuTheoThangAsync(targetYear, cancellationToken);
        }

        return new ReportExportData(
            targetYear, start, end,
            thuChiData, khoangNgayData, nvData, khData, spQuyData,
            thangData, topSpData, topKhData, thuChiThangData, nvQuyData);
    }

    public async Task<byte[]> ExportExcelAsync(string? loaiBaoCao, int? nam, DateTime? tuNgay, DateTime? denNgay, CancellationToken cancellationToken = default)
    {
        var data = await LoadExportDataAsync(loaiBaoCao, nam, tuNgay, denNgay, cancellationToken);
        return BaoCaoExcelExporter.ExportToExcel(
            loaiBaoCao, data.TargetYear, data.Start, data.End,
            data.ThuChiData, data.KhoangNgayData, data.NvData, data.KhData,
            data.SpQuyData, data.ThangData, data.TopSpData, data.TopKhData,
            data.ThuChiThangData, data.NvQuyData);
    }

    public async Task<byte[]> ExportPdfAsync(string? loaiBaoCao, int? nam, DateTime? tuNgay, DateTime? denNgay, CancellationToken cancellationToken = default)
    {
        var data = await LoadExportDataAsync(loaiBaoCao, nam, tuNgay, denNgay, cancellationToken);
        return BaoCaoPdfExporter.ExportToPdf(
            loaiBaoCao, data.TargetYear, data.Start, data.End,
            data.ThuChiData, data.KhoangNgayData, data.NvData, data.KhData,
            data.SpQuyData, data.ThangData, data.TopSpData, data.TopKhData,
            data.ThuChiThangData, data.NvQuyData);
    }
}
