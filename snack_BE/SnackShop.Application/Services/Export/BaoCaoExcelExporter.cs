using ClosedXML.Excel;
using SnackShop.Application.DTOs.BaoCao;

namespace SnackShop.Application.Services.Export;

public static class BaoCaoExcelExporter
{
    private const string FontName = "Segoe UI";
    private static readonly XLColor PrimaryColor = XLColor.FromHtml("#EA580C");
    private static readonly XLColor HeaderTextColor = XLColor.White;
    private static readonly XLColor AlternateRowColor = XLColor.FromHtml("#F8FAFC");
    private static readonly XLColor SummaryRowColor = XLColor.FromHtml("#FFEDD5");
    private static readonly XLColor SummaryTextColor = XLColor.FromHtml("#9A3412");
    private static readonly XLColor BorderColor = XLColor.FromHtml("#CBD5E1");

    public static byte[] ExportToExcel(
        string? loaiBaoCao,
        int targetYear,
        DateTime tuNgay,
        DateTime denNgay,
        ThongKeThuChiLoiNhuanDto? thuChiData,
        ThongKeTheoKhoangNgayDto? khoangNgayData,
        ThongKeDoiTuongTheoNamDto? nvData,
        ThongKeDoiTuongTheoNamDto? khData,
        ThongKeSanPhamTheoQuyDto? spQuyData,
        List<DoanhThuTheoThangDto>? thangData,
        List<SanPhamBanChayDto>? topSpData,
        List<TopKhachHangDto>? topKhData = null,
        ThuChiTheoThangDto? thuChiThangData = null,
        ThongKeNhanVienTheoQuyDto? nvQuyData = null,
        BaoCaoPhanTichTheoKyDto? phanTichTheoKyData = null)
    {
        using var workbook = new XLWorkbook();
        var isAll = string.IsNullOrEmpty(loaiBaoCao) || loaiBaoCao.Equals("all", StringComparison.OrdinalIgnoreCase);

        if (isAll || loaiBaoCao!.Equals("phan-tich-theo-ky", StringComparison.OrdinalIgnoreCase))
        {
            if (phanTichTheoKyData != null)
            {
                AddPhanTichTheoKySheet(workbook, phanTichTheoKyData);
                AddTop5TheoKySheet(workbook, phanTichTheoKyData);
            }
        }

        if (isAll || loaiBaoCao!.Equals("profit-quarter", StringComparison.OrdinalIgnoreCase))
        {
            if (thuChiData != null)
                AddThuChiSheet(workbook, thuChiData, targetYear);
        }

        if (isAll || loaiBaoCao!.Equals("date-range", StringComparison.OrdinalIgnoreCase))
        {
            if (khoangNgayData != null)
                AddKhoangNgaySheet(workbook, khoangNgayData, tuNgay, denNgay);
        }

        if (isAll || loaiBaoCao!.Equals("top-customer", StringComparison.OrdinalIgnoreCase) || loaiBaoCao!.Equals("customer", StringComparison.OrdinalIgnoreCase))
        {
            if (topKhData != null && topKhData.Count > 0)
                AddTopKhachHangSheet(workbook, topKhData);
            else if (khData != null)
                AddDoiTuongSheet(workbook, khData, "DoanhThu_KhachHang", "BÁO CÁO DOANH THU THEO KHÁCH HÀNG QUA CÁC NĂM", "Khách hàng (KH)");
        }

        if (isAll || loaiBaoCao!.Equals("employee", StringComparison.OrdinalIgnoreCase) || loaiBaoCao!.Equals("nhan_vien", StringComparison.OrdinalIgnoreCase))
        {
            if (nvData != null)
                AddDoiTuongSheet(workbook, nvData, "DoanhThu_NhanVien", "BÁO CÁO DOANH THU THEO NHÂN VIÊN QUA CÁC NĂM", "Nhân viên (NV)");
        }

        if (isAll || loaiBaoCao!.Equals("employee-quarter", StringComparison.OrdinalIgnoreCase))
        {
            if (nvQuyData != null)
                AddNhanVienQuySheet(workbook, nvQuyData, targetYear);
        }

        if (isAll || loaiBaoCao!.Equals("top-products", StringComparison.OrdinalIgnoreCase) || loaiBaoCao!.Equals("san-pham-ban-chay", StringComparison.OrdinalIgnoreCase))
        {
            if (topSpData != null)
                AddTopSanPhamSheet(workbook, topSpData);
        }

        if (isAll || loaiBaoCao!.Equals("product-quarter", StringComparison.OrdinalIgnoreCase))
        {
            if (spQuyData != null)
                AddSanPhamQuySheet(workbook, spQuyData, targetYear);
        }

        if (isAll || loaiBaoCao!.Equals("thu-chi-thang", StringComparison.OrdinalIgnoreCase))
        {
            if (thuChiThangData != null)
                AddThuChiThangSheet(workbook, thuChiThangData, targetYear);
        }

        if (loaiBaoCao != null && loaiBaoCao.Equals("overview-month", StringComparison.OrdinalIgnoreCase))
        {
            if (thangData != null)
                AddDoanhThuThangSheet(workbook, thangData, targetYear);
            if (topSpData != null)
                AddTopSanPhamSheet(workbook, topSpData);
        }

        // If no sheet was added, create a placeholder sheet
        if (workbook.Worksheets.Count == 0)
        {
            var ws = workbook.Worksheets.Add("BaoCao");
            ws.Cell(1, 1).Value = "Không có dữ liệu báo cáo để xuất.";
        }

        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return ms.ToArray();
    }

    private static void SetupTitle(IXLWorksheet ws, string title, string subTitle, int colSpan)
    {
        ws.Cell(1, 1).Value = "TIỆM ĂN VẶT SNACKSHOP";
        ws.Range(1, 1, 1, colSpan).Merge();
        ws.Row(1).Height = 24;
        ws.Cell(1, 1).Style.Font.FontName = FontName;
        ws.Cell(1, 1).Style.Font.FontSize = 14;
        ws.Cell(1, 1).Style.Font.Bold = true;
        ws.Cell(1, 1).Style.Font.FontColor = PrimaryColor;
        ws.Cell(1, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Left;
        ws.Cell(1, 1).Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;

        ws.Cell(2, 1).Value = title;
        ws.Range(2, 1, 2, colSpan).Merge();
        ws.Row(2).Height = 28;
        ws.Cell(2, 1).Style.Font.FontName = FontName;
        ws.Cell(2, 1).Style.Font.FontSize = 16;
        ws.Cell(2, 1).Style.Font.Bold = true;
        ws.Cell(2, 1).Style.Font.FontColor = XLColor.FromHtml("#1E293B");
        ws.Cell(2, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Left;
        ws.Cell(2, 1).Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;

        ws.Cell(3, 1).Value = $"{subTitle} | Ngày xuất: {DateTime.Now:dd/MM/yyyy HH:mm} | Người lập: Ban Quản lý SnackShop";
        ws.Range(3, 1, 3, colSpan).Merge();
        ws.Row(3).Height = 20;
        ws.Cell(3, 1).Style.Font.FontName = FontName;
        ws.Cell(3, 1).Style.Font.FontSize = 10;
        ws.Cell(3, 1).Style.Font.Italic = true;
        ws.Cell(3, 1).Style.Font.FontColor = XLColor.FromHtml("#64748B");
        ws.Cell(3, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Left;
        ws.Cell(3, 1).Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;

        ws.Row(4).Height = 12; // Empty spacer row
    }

    private static void StyleHeaderCell(IXLCell cell)
    {
        cell.Style.Font.FontName = FontName;
        cell.Style.Font.FontSize = 11;
        cell.Style.Font.Bold = true;
        cell.Style.Font.FontColor = HeaderTextColor;
        cell.Style.Fill.BackgroundColor = PrimaryColor;
        cell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        cell.Style.Border.OutsideBorderColor = BorderColor;
    }

    private static void StyleDataCell(IXLCell cell, bool isAlt, bool isNumber = false)
    {
        cell.Style.Font.FontName = FontName;
        cell.Style.Font.FontSize = 10;
        if (isAlt)
            cell.Style.Fill.BackgroundColor = AlternateRowColor;
        cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        cell.Style.Border.OutsideBorderColor = BorderColor;
        cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;

        if (isNumber)
        {
            cell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            cell.Style.NumberFormat.Format = "#,##0 \"₫\"";
        }
    }

    private static void StyleSummaryCell(IXLCell cell, bool isNumber = false)
    {
        cell.Style.Font.FontName = FontName;
        cell.Style.Font.FontSize = 11;
        cell.Style.Font.Bold = true;
        cell.Style.Font.FontColor = SummaryTextColor;
        cell.Style.Fill.BackgroundColor = SummaryRowColor;
        cell.Style.Border.TopBorder = XLBorderStyleValues.Thin;
        cell.Style.Border.TopBorderColor = BorderColor;
        cell.Style.Border.BottomBorder = XLBorderStyleValues.Double;
        cell.Style.Border.BottomBorderColor = BorderColor;
        cell.Style.Border.LeftBorder = XLBorderStyleValues.Thin;
        cell.Style.Border.LeftBorderColor = BorderColor;
        cell.Style.Border.RightBorder = XLBorderStyleValues.Thin;
        cell.Style.Border.RightBorderColor = BorderColor;
        cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;

        if (isNumber)
        {
            cell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            cell.Style.NumberFormat.Format = "#,##0 \"₫\"";
        }
    }

    private static void WriteHeaders(IXLWorksheet ws, int row, IReadOnlyList<string> headers)
    {
        ws.Row(row).Height = 26;
        for (int i = 0; i < headers.Count; i++)
        {
            var cell = ws.Cell(row, i + 1);
            cell.Value = headers[i];
            StyleHeaderCell(cell);
        }
    }

    // 1. THU - CHI - LỢI NHUẬN SHEET
    private static void AddThuChiSheet(XLWorkbook wb, ThongKeThuChiLoiNhuanDto data, int year)
    {
        var ws = wb.Worksheets.Add("Thu-Chi-Loi-Nhuan");
        SetupTitle(ws, $"MA TRẬN THU - CHI & LỢI NHUẬN THEO QUÝ (NĂM {year})", $"Kỳ báo cáo: Năm {year}", 6);

        WriteHeaders(ws, 5, ["Chỉ tiêu", "Quý 1 (Q1)", "Quý 2 (Q2)", "Quý 3 (Q3)", "Quý 4 (Q4)", "Tổng cộng (TC)"]);

        int rowIdx = 6;
        for (int idx = 0; idx < data.Rows.Count; idx++)
        {
            var r = data.Rows[idx];
            bool isAlt = idx % 2 == 1;
            ws.Row(rowIdx).Height = 22;

            var c1 = ws.Cell(rowIdx, 1);
            c1.Value = r.ChiTieu;
            StyleDataCell(c1, isAlt);
            c1.Style.Font.Bold = true;

            var c2 = ws.Cell(rowIdx, 2); c2.Value = (double)r.Q1; StyleDataCell(c2, isAlt, true);
            var c3 = ws.Cell(rowIdx, 3); c3.Value = (double)r.Q2; StyleDataCell(c3, isAlt, true);
            var c4 = ws.Cell(rowIdx, 4); c4.Value = (double)r.Q3; StyleDataCell(c4, isAlt, true);
            var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)r.Q4; StyleDataCell(c5, isAlt, true);
            var c6 = ws.Cell(rowIdx, 6); c6.Value = (double)r.TongCong; StyleDataCell(c6, isAlt, true);
            c6.Style.Font.Bold = true;

            rowIdx++;
        }

        ws.Columns().AdjustToContents();
    }

    // 2. KHOẢNG NGÀY SHEET
    private static void AddKhoangNgaySheet(XLWorkbook wb, ThongKeTheoKhoangNgayDto data, DateTime tuNgay, DateTime denNgay)
    {
        var ws = wb.Worksheets.Add("Khoang-Ngay");
        SetupTitle(ws, "THỐNG KÊ TỔNG TIỀN HÓA ĐƠN THEO KHOẢNG THỜI GIAN",
            $"Từ ngày: {tuNgay:dd/MM/yyyy} đến ngày: {denNgay:dd/MM/yyyy}", 7);

        // Summary cards in row 5 & 6
        ws.Cell(5, 1).Value = "TỔNG SỐ HÓA ĐƠN:";
        ws.Cell(5, 1).Style.Font.Bold = true;
        ws.Cell(5, 1).Style.Font.FontColor = PrimaryColor;
        ws.Cell(5, 2).Value = data.TongSoHoaDon;
        ws.Cell(5, 2).Style.Font.Bold = true;

        ws.Cell(5, 4).Value = "TỔNG DOANH THU:";
        ws.Cell(5, 4).Style.Font.Bold = true;
        ws.Cell(5, 4).Style.Font.FontColor = PrimaryColor;
        ws.Cell(5, 5).Value = (double)data.TongDoanhThu;
        ws.Cell(5, 5).Style.Font.Bold = true;
        ws.Cell(5, 5).Style.NumberFormat.Format = "#,##0 \"₫\"";

        WriteHeaders(ws, 7, ["STT", "Số Hóa Đơn", "Mã Đơn Hàng", "Khách Hàng", "Nhân Viên Lập HĐ", "Ngày Xuất HĐ", "Tổng Tiền (VNĐ)"]);

        int rowIdx = 8;
        for (int i = 0; i < data.DanhSachHoaDon.Count; i++)
        {
            var hd = data.DanhSachHoaDon[i];
            bool isAlt = i % 2 == 1;
            ws.Row(rowIdx).Height = 20;

            var c1 = ws.Cell(rowIdx, 1); c1.Value = i + 1; StyleDataCell(c1, isAlt); c1.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c2 = ws.Cell(rowIdx, 2); c2.Value = hd.SoHoaDon; StyleDataCell(c2, isAlt); c2.Style.Font.Bold = true;
            var c3 = ws.Cell(rowIdx, 3); c3.Value = hd.MaCodeDonHang; StyleDataCell(c3, isAlt);
            var c4 = ws.Cell(rowIdx, 4); c4.Value = hd.TenKhachHang; StyleDataCell(c4, isAlt);
            var c5 = ws.Cell(rowIdx, 5); c5.Value = string.IsNullOrEmpty(hd.TenNhanVien) ? "Hệ thống" : hd.TenNhanVien; StyleDataCell(c5, isAlt);
            var c6 = ws.Cell(rowIdx, 6); c6.Value = hd.NgayXuatHoaDon.ToString("dd/MM/yyyy HH:mm"); StyleDataCell(c6, isAlt); c6.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c7 = ws.Cell(rowIdx, 7); c7.Value = (double)hd.TongTien; StyleDataCell(c7, isAlt, true);

            rowIdx++;
        }

        // Summary row
        ws.Row(rowIdx).Height = 24;
        var sLabel = ws.Cell(rowIdx, 1);
        sLabel.Value = "TỔNG CỘNG";
        ws.Range(rowIdx, 1, rowIdx, 6).Merge();
        StyleSummaryCell(sLabel);
        sLabel.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

        for (int c = 2; c <= 6; c++)
            StyleSummaryCell(ws.Cell(rowIdx, c));

        var sVal = ws.Cell(rowIdx, 7);
        sVal.Value = (double)data.TongDoanhThu;
        StyleSummaryCell(sVal, true);

        ws.Columns().AdjustToContents();
    }

    // 3. ĐỐI TƯỢNG (NHÂN VIÊN / KHÁCH HÀNG) SHEET
    private static void AddDoiTuongSheet(XLWorkbook wb, ThongKeDoiTuongTheoNamDto data, string sheetName, string title, string objHeader)
    {
        var ws = wb.Worksheets.Add(sheetName);
        var years = data.DanhSachNam;
        int colSpan = 3 + years.Count;
        SetupTitle(ws, title, "Thống kê doanh số theo đối tượng qua các năm", colSpan);

        var headerList = new List<string> { "Mã", objHeader };
        foreach (var yr in years)
            headerList.Add($"Năm {yr}");
        headerList.Add("Tổng cộng (TC)");

        WriteHeaders(ws, 5, headerList);

        int rowIdx = 6;
        for (int idx = 0; idx < data.Items.Count; idx++)
        {
            var item = data.Items[idx];
            bool isAlt = idx % 2 == 1;
            ws.Row(rowIdx).Height = 22;

            var c1 = ws.Cell(rowIdx, 1); c1.Value = item.MaDinhDanh; StyleDataCell(c1, isAlt); c1.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center; c1.Style.Font.Bold = true;
            var c2 = ws.Cell(rowIdx, 2); c2.Value = item.TenDoiTuong; StyleDataCell(c2, isAlt);

            int col = 3;
            foreach (var yr in years)
            {
                var val = item.DoanhThuTheoNam.TryGetValue(yr.ToString(), out var v) ? v : 0m;
                var cell = ws.Cell(rowIdx, col);
                cell.Value = (double)val;
                StyleDataCell(cell, isAlt, true);
                col++;
            }

            var cTc = ws.Cell(rowIdx, col);
            cTc.Value = (double)item.TongCong;
            StyleDataCell(cTc, isAlt, true);
            cTc.Style.Font.Bold = true;

            rowIdx++;
        }

        // Grand Total row
        if (data.TongCongToanBo != null)
        {
            ws.Row(rowIdx).Height = 24;
            var sLabel = ws.Cell(rowIdx, 1);
            sLabel.Value = "TC";
            StyleSummaryCell(sLabel);
            sLabel.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

            var sName = ws.Cell(rowIdx, 2);
            sName.Value = "Tổng cộng toàn bộ";
            StyleSummaryCell(sName);

            int col = 3;
            foreach (var yr in years)
            {
                var val = data.TongCongToanBo.DoanhThuTheoNam.TryGetValue(yr.ToString(), out var v) ? v : 0m;
                var cell = ws.Cell(rowIdx, col);
                cell.Value = (double)val;
                StyleSummaryCell(cell, true);
                col++;
            }

            var sTc = ws.Cell(rowIdx, col);
            sTc.Value = (double)data.TongCongToanBo.TongCong;
            StyleSummaryCell(sTc, true);
        }

        ws.Columns().AdjustToContents();
    }

    // 4. SẢN PHẨM THEO QUÝ SHEET
    private static void AddSanPhamQuySheet(XLWorkbook wb, ThongKeSanPhamTheoQuyDto data, int year)
    {
        var summary = data.TongCongToanBo == null
            ? ((decimal Q1, decimal Q2, decimal Q3, decimal Q4, decimal TongCong)?)null
            : (data.TongCongToanBo.Q1, data.TongCongToanBo.Q2, data.TongCongToanBo.Q3, data.TongCongToanBo.Q4, data.TongCongToanBo.TongCong);

        AddQuarterlyMatrixSheet(
            wb,
            "SanPham-Theo-Quy",
            $"MA TRẬN DOANH SỐ MÓN ĂN VẶT THEO QUÝ (NĂM {year})",
            $"Kỳ báo cáo: Năm {year}",
            "Mã SP",
            "Tên Món Ăn Vặt",
            data.Items,
            (_, idx) => $"SP{idx + 1:D2}",
            sp => sp.TenSanPham,
            sp => sp.Q1,
            sp => sp.Q2,
            sp => sp.Q3,
            sp => sp.Q4,
            sp => sp.TongCong,
            summary);
    }

    private static void AddQuarterlyMatrixSheet<T>(
        XLWorkbook wb,
        string sheetName,
        string title,
        string subtitle,
        string codeHeader,
        string nameHeader,
        IReadOnlyList<T> items,
        Func<T, int, string> getCode,
        Func<T, string> getName,
        Func<T, decimal> getQ1,
        Func<T, decimal> getQ2,
        Func<T, decimal> getQ3,
        Func<T, decimal> getQ4,
        Func<T, decimal> getTotal,
        (decimal Q1, decimal Q2, decimal Q3, decimal Q4, decimal TongCong)? summary)
    {
        var ws = wb.Worksheets.Add(sheetName);
        SetupTitle(ws, title, subtitle, 8);

        WriteHeaders(ws, 5, ["STT", codeHeader, nameHeader, "Quý 1 (Q1)", "Quý 2 (Q2)", "Quý 3 (Q3)", "Quý 4 (Q4)", "Tổng cộng (TC)"]);

        int rowIdx = 6;
        for (int idx = 0; idx < items.Count; idx++)
        {
            var item = items[idx];
            bool isAlt = idx % 2 == 1;
            ws.Row(rowIdx).Height = 20;

            var c1 = ws.Cell(rowIdx, 1); c1.Value = idx + 1; StyleDataCell(c1, isAlt); c1.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c2 = ws.Cell(rowIdx, 2); c2.Value = getCode(item, idx); StyleDataCell(c2, isAlt); c2.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center; c2.Style.Font.Bold = true;
            var c3 = ws.Cell(rowIdx, 3); c3.Value = getName(item); StyleDataCell(c3, isAlt);

            var c4 = ws.Cell(rowIdx, 4); c4.Value = (double)getQ1(item); StyleDataCell(c4, isAlt, true);
            var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)getQ2(item); StyleDataCell(c5, isAlt, true);
            var c6 = ws.Cell(rowIdx, 6); c6.Value = (double)getQ3(item); StyleDataCell(c6, isAlt, true);
            var c7 = ws.Cell(rowIdx, 7); c7.Value = (double)getQ4(item); StyleDataCell(c7, isAlt, true);
            var c8 = ws.Cell(rowIdx, 8); c8.Value = (double)getTotal(item); StyleDataCell(c8, isAlt, true);
            c8.Style.Font.Bold = true;

            rowIdx++;
        }

        if (summary.HasValue)
        {
            var s = summary.Value;
            ws.Row(rowIdx).Height = 24;
            var sLabel = ws.Cell(rowIdx, 1);
            sLabel.Value = "TC";
            StyleSummaryCell(sLabel);
            sLabel.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

            var sCode = ws.Cell(rowIdx, 2);
            sCode.Value = "--";
            StyleSummaryCell(sCode);
            sCode.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

            var sName = ws.Cell(rowIdx, 3);
            sName.Value = "Tổng cộng toàn bộ";
            StyleSummaryCell(sName);

            var c4 = ws.Cell(rowIdx, 4); c4.Value = (double)s.Q1; StyleSummaryCell(c4, true);
            var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)s.Q2; StyleSummaryCell(c5, true);
            var c6 = ws.Cell(rowIdx, 6); c6.Value = (double)s.Q3; StyleSummaryCell(c6, true);
            var c7 = ws.Cell(rowIdx, 7); c7.Value = (double)s.Q4; StyleSummaryCell(c7, true);
            var c8 = ws.Cell(rowIdx, 8); c8.Value = (double)s.TongCong; StyleSummaryCell(c8, true);
        }

        ws.Columns().AdjustToContents();
    }

    // 5. DOANH THU THÁNG SHEET
    private static void AddDoanhThuThangSheet(XLWorkbook wb, List<DoanhThuTheoThangDto> data, int year)
    {
        var ws = wb.Worksheets.Add("DoanhThu-Theo-Thang");
        SetupTitle(ws, $"BÁO CÁO DOANH THU THEO TỪNG THÁNG (NĂM {year})", $"Kỳ báo cáo: Năm {year}", 5);

        WriteHeaders(ws, 5, ["STT", "Kỳ Báo Cáo (Tháng)", "Số Đơn Đã Giao", "Doanh Thu Thực Tế (VNĐ)", "Giá Trị TB / Đơn (AOV)"]);

        int rowIdx = 6;
        long totalOrders = 0;
        decimal totalRevenue = 0;

        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            bool isAlt = i % 2 == 1;
            totalOrders += item.SoDon;
            totalRevenue += item.DoanhThu;
            var aov = item.SoDon > 0 ? (double)(item.DoanhThu / item.SoDon) : 0;

            ws.Row(rowIdx).Height = 20;
            var c1 = ws.Cell(rowIdx, 1); c1.Value = i + 1; StyleDataCell(c1, isAlt); c1.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c2 = ws.Cell(rowIdx, 2); c2.Value = item.Thang; StyleDataCell(c2, isAlt); c2.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center; c2.Style.Font.Bold = true;
            var c3 = ws.Cell(rowIdx, 3); c3.Value = item.SoDon; StyleDataCell(c3, isAlt); c3.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            var c4 = ws.Cell(rowIdx, 4); c4.Value = (double)item.DoanhThu; StyleDataCell(c4, isAlt, true);
            var c5 = ws.Cell(rowIdx, 5); c5.Value = aov; StyleDataCell(c5, isAlt, true);

            rowIdx++;
        }

        // Summary row
        ws.Row(rowIdx).Height = 24;
        var sLabel = ws.Cell(rowIdx, 1);
        sLabel.Value = "TỔNG CỘNG";
        ws.Range(rowIdx, 1, rowIdx, 2).Merge();
        StyleSummaryCell(sLabel);
        sLabel.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

        StyleSummaryCell(ws.Cell(rowIdx, 2));

        var sOrders = ws.Cell(rowIdx, 3);
        sOrders.Value = totalOrders;
        StyleSummaryCell(sOrders);
        sOrders.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;

        var sRev = ws.Cell(rowIdx, 4);
        sRev.Value = (double)totalRevenue;
        StyleSummaryCell(sRev, true);

        var sAov = ws.Cell(rowIdx, 5);
        sAov.Value = totalOrders > 0 ? (double)(totalRevenue / totalOrders) : 0;
        StyleSummaryCell(sAov, true);

        ws.Columns().AdjustToContents();
    }

    // 6. TOP SẢN PHẨM BÁN CHẠY SHEET
    private static void AddTopSanPhamSheet(XLWorkbook wb, List<SanPhamBanChayDto> data)
    {
        var ws = wb.Worksheets.Add("Top-SanPham-BanChay");
        SetupTitle(ws, "BẢNG XẾP HẠNG MÓN ĂN VẶT BÁN CHẠY NHẤT", "Tổng hợp số lượng bán và doanh số tích lũy", 5);

        WriteHeaders(ws, 5, ["Hạng", "Mã Sản Phẩm", "Tên Món Ăn Vặt", "Đã Bán (Phần)", "Tổng Doanh Số (VNĐ)"]);

        int rowIdx = 6;
        for (int i = 0; i < data.Count; i++)
        {
            var sp = data[i];
            bool isAlt = i % 2 == 1;
            ws.Row(rowIdx).Height = 20;

            var c1 = ws.Cell(rowIdx, 1); c1.Value = $"Top {i + 1}"; StyleDataCell(c1, isAlt); c1.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center; c1.Style.Font.Bold = true;
            var c2 = ws.Cell(rowIdx, 2); c2.Value = sp.MaSanPham.ToString().Substring(0, 8); StyleDataCell(c2, isAlt); c2.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c3 = ws.Cell(rowIdx, 3); c3.Value = sp.TenSanPham; StyleDataCell(c3, isAlt);
            var c4 = ws.Cell(rowIdx, 4); c4.Value = sp.TongSoLuongBan; StyleDataCell(c4, isAlt); c4.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)sp.TongDoanhThu; StyleDataCell(c5, isAlt, true);

            rowIdx++;
        }

        ws.Columns().AdjustToContents();
    }

    // 7. TOP KHÁCH HÀNG SHEET
    private static void AddTopKhachHangSheet(XLWorkbook wb, List<TopKhachHangDto> data)
    {
        var ws = wb.Worksheets.Add("Top10-KhachHang");
        SetupTitle(ws, "BẢNG XẾP HẠNG TOP KHÁCH HÀNG CHI TIÊU NHIỀU NHẤT", "Thống kê tổng chi tiêu tích lũy theo từng khách hàng", 5);

        WriteHeaders(ws, 5, ["Hạng", "Tên Khách Hàng", "Số Điện Thoại", "Số Hóa Đơn", "Tổng Chi Tiêu (VNĐ)"]);

        decimal totalSpend = 0;
        int totalInvoices = 0;
        int rowIdx = 6;
        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            bool isAlt = i % 2 == 1;
            totalSpend += item.TongChiTieu;
            totalInvoices += item.SoHoaDon;

            ws.Row(rowIdx).Height = 20;
            var c1 = ws.Cell(rowIdx, 1); c1.Value = item.Hang > 0 ? item.Hang : (i + 1); StyleDataCell(c1, isAlt); c1.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c2 = ws.Cell(rowIdx, 2); c2.Value = item.TenKhachHang; StyleDataCell(c2, isAlt); c2.Style.Font.Bold = true;
            var c3 = ws.Cell(rowIdx, 3); c3.Value = item.SoDienThoai ?? "N/A"; StyleDataCell(c3, isAlt); c3.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c4 = ws.Cell(rowIdx, 4); c4.Value = item.SoHoaDon; StyleDataCell(c4, isAlt); c4.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)item.TongChiTieu; StyleDataCell(c5, isAlt, true);

            rowIdx++;
        }

        // Summary row
        ws.Row(rowIdx).Height = 24;
        var sLabel = ws.Cell(rowIdx, 1);
        sLabel.Value = "TỔNG CỘNG";
        ws.Range(rowIdx, 1, rowIdx, 3).Merge();
        StyleSummaryCell(sLabel);
        sLabel.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

        StyleSummaryCell(ws.Cell(rowIdx, 2));
        StyleSummaryCell(ws.Cell(rowIdx, 3));

        var sInv = ws.Cell(rowIdx, 4);
        sInv.Value = totalInvoices;
        StyleSummaryCell(sInv);
        sInv.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;

        var sSpend = ws.Cell(rowIdx, 5);
        sSpend.Value = (double)totalSpend;
        StyleSummaryCell(sSpend, true);

        ws.Columns().AdjustToContents();
    }

    // 8. THU CHI THEO THÁNG SHEET
    private static void AddThuChiThangSheet(XLWorkbook wb, ThuChiTheoThangDto data, int year)
    {
        var ws = wb.Worksheets.Add($"ThuChi-12Thang-{year}");
        SetupTitle(ws, $"BÁO CÁO TỔNG QUAN THU - CHI - LỢI NHUẬN NĂM {year}", "Thống kê chi tiết doanh thu, chi phí nhập hàng và lợi nhuận theo từng tháng", 6);

        WriteHeaders(ws, 5, ["STT", "Tháng", "Số Đơn Giao", "Tổng Thu (VNĐ)", "Tổng Chi (VNĐ)", "Lợi Nhuận (VNĐ)"]);

        int rowIdx = 6;
        for (int i = 0; i < data.ChiTiet.Count; i++)
        {
            var item = data.ChiTiet[i];
            bool isAlt = i % 2 == 1;

            ws.Row(rowIdx).Height = 20;
            var c1 = ws.Cell(rowIdx, 1); c1.Value = i + 1; StyleDataCell(c1, isAlt); c1.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var c2 = ws.Cell(rowIdx, 2); c2.Value = !string.IsNullOrEmpty(item.NhanDayDu) ? item.NhanDayDu : $"Tháng {item.Thang:D2}/{year}"; StyleDataCell(c2, isAlt); c2.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center; c2.Style.Font.Bold = true;
            var c3 = ws.Cell(rowIdx, 3); c3.Value = item.SoDon; StyleDataCell(c3, isAlt); c3.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
            var c4 = ws.Cell(rowIdx, 4); c4.Value = (double)item.Thu; StyleDataCell(c4, isAlt, true);
            var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)item.Chi; StyleDataCell(c5, isAlt, true);
            var c6 = ws.Cell(rowIdx, 6); c6.Value = (double)item.LoiNhuan; StyleDataCell(c6, isAlt, true);
            if (item.LoiNhuan < 0) c6.Style.Font.FontColor = XLColor.Red;

            rowIdx++;
        }

        // Summary row
        ws.Row(rowIdx).Height = 24;
        var sLabel = ws.Cell(rowIdx, 1);
        sLabel.Value = "TỔNG CỘNG";
        ws.Range(rowIdx, 1, rowIdx, 2).Merge();
        StyleSummaryCell(sLabel);
        sLabel.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

        StyleSummaryCell(ws.Cell(rowIdx, 2));

        var sOrders = ws.Cell(rowIdx, 3);
        sOrders.Value = data.TongDon;
        StyleSummaryCell(sOrders);
        sOrders.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;

        var sThu = ws.Cell(rowIdx, 4);
        sThu.Value = (double)data.TongThu;
        StyleSummaryCell(sThu, true);

        var sChi = ws.Cell(rowIdx, 5);
        sChi.Value = (double)data.TongChi;
        StyleSummaryCell(sChi, true);

        var sLn = ws.Cell(rowIdx, 6);
        sLn.Value = (double)data.LoiNhuan;
        StyleSummaryCell(sLn, true);
        if (data.LoiNhuan < 0) sLn.Style.Font.FontColor = XLColor.Red;

        ws.Columns().AdjustToContents();
    }

    // 9. TIỀN HÓA ĐƠN NHÂN VIÊN THEO QUÝ SHEET
    private static void AddNhanVienQuySheet(XLWorkbook wb, ThongKeNhanVienTheoQuyDto data, int year)
    {
        var periodLabel = data.TuNgay.HasValue && data.DenNgay.HasValue
            ? $"Từ {data.TuNgay.Value:dd/MM/yyyy} đến {data.DenNgay.Value:dd/MM/yyyy}"
            : $"Năm {year}";
        var summary = data.TongCongToanBo == null
            ? ((decimal Q1, decimal Q2, decimal Q3, decimal Q4, decimal TongCong)?)null
            : (data.TongCongToanBo.Q1, data.TongCongToanBo.Q2, data.TongCongToanBo.Q3, data.TongCongToanBo.Q4, data.TongCongToanBo.TongCong);

        AddQuarterlyMatrixSheet(
            wb,
            "NhanVien-Theo-Quy",
            $"THỐNG KÊ TIỀN HÓA ĐƠN CỦA NHÂN VIÊN THEO QUÝ (NĂM {year})",
            $"Kỳ báo cáo: {periodLabel}",
            "Mã NV",
            "Tên Nhân Viên",
            data.Items,
            (nv, _) => nv.MaDinhDanh,
            nv => nv.TenNhanVien,
            nv => nv.Q1,
            nv => nv.Q2,
            nv => nv.Q3,
            nv => nv.Q4,
            nv => nv.TongCong,
            summary);
    }

    // 10. PHÂN TÍCH DOANH THU THEO KỲ (SẢN PHẨM / NHÂN VIÊN / KHÁCH HÀNG × QUÝ / THÁNG)
    private static void AddPhanTichTheoKySheet(XLWorkbook wb, BaoCaoPhanTichTheoKyDto data)
    {
        var objLabel = data.XemTheo switch
        {
            "nhan_vien" => "Nhân viên",
            "khach_hang" => "Khách hàng",
            _ => "Sản phẩm"
        };
        var columnPeriods = data.KyBaoCao == "nam" ? new List<KyBaoCaoMetaDto>() : data.KyList;
        var kyLabel = data.KyBaoCao switch { "nam" => "Năm", "thang" => "12 Tháng", _ => "4 Quý" };
        var limitLabel = data.HienThi switch
        {
            "top_20" => "Top 20",
            "tat_ca" => "Tất cả",
            _ => "Top 10"
        };

        var sheetName = $"PhanTich-{data.XemTheo}-{data.KyBaoCao}";
        if (sheetName.Length > 31) sheetName = sheetName[..31];
        var ws = wb.Worksheets.Add(sheetName);

        var colSpan = 4 + columnPeriods.Count;
        SetupTitle(
            ws,
            $"{data.NhanChiTieu.ToUpperInvariant()} THEO {kyLabel.ToUpperInvariant()} (NĂM {data.Nam})",
            $"Xem theo: {objLabel} | Kỳ báo cáo: {kyLabel} | Hiển thị: {limitLabel} ({data.Items.Count}/{data.TongSoDoiTuong} đối tượng)",
            colSpan);

        var headers = new List<string> { "Hạng", "Mã", objLabel };
        headers.AddRange(columnPeriods.Select(k => k.FullLabel));
        headers.Add("Tổng năm");
        WriteHeaders(ws, 5, headers);

        int rowIdx = 6;
        for (int i = 0; i < data.Items.Count; i++)
        {
            var item = data.Items[i];
            bool isAlt = i % 2 == 1;
            ws.Row(rowIdx).Height = 20;

            var cRank = ws.Cell(rowIdx, 1); cRank.Value = item.Hang; StyleDataCell(cRank, isAlt); cRank.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            var cCode = ws.Cell(rowIdx, 2); cCode.Value = item.MaHienThi; StyleDataCell(cCode, isAlt); cCode.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center; cCode.Style.Font.Bold = true;
            var cName = ws.Cell(rowIdx, 3); cName.Value = item.TenDoiTuong; StyleDataCell(cName, isAlt);

            int col = 4;
            foreach (var ky in columnPeriods)
            {
                var cell = ws.Cell(rowIdx, col);
                cell.Value = (double)item.GiaTriTheoKy.GetValueOrDefault(ky.Key, 0m);
                StyleDataCell(cell, isAlt, true);
                col++;
            }

            var cTotal = ws.Cell(rowIdx, col);
            cTotal.Value = (double)item.TongNam;
            StyleDataCell(cTotal, isAlt, true);
            cTotal.Style.Font.Bold = true;

            rowIdx++;
        }

        // Dòng tổng 1: Tổng các dòng đang hiển thị
        WritePhanTichSummaryRow(ws, rowIdx, $"Tổng các dòng đang hiển thị ({data.Items.Count} dòng)", columnPeriods, data.TongDangHienThi);
        rowIdx++;

        // Dòng tổng 2: Tổng toàn kỳ
        WritePhanTichSummaryRow(ws, rowIdx, $"Tổng toàn kỳ ({data.TongSoDoiTuong} đối tượng)", columnPeriods, data.TongToanKy);

        ws.Columns().AdjustToContents();
    }

    private static void WritePhanTichSummaryRow(
        IXLWorksheet ws,
        int rowIdx,
        string label,
        IReadOnlyList<KyBaoCaoMetaDto> kyList,
        IReadOnlyDictionary<string, decimal> totals)
    {
        ws.Row(rowIdx).Height = 23;
        ws.Cell(rowIdx, 1).Value = "TC";
        StyleSummaryCell(ws.Cell(rowIdx, 1));
        ws.Cell(rowIdx, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

        ws.Cell(rowIdx, 2).Value = "--";
        StyleSummaryCell(ws.Cell(rowIdx, 2));
        ws.Cell(rowIdx, 2).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

        ws.Cell(rowIdx, 3).Value = label;
        StyleSummaryCell(ws.Cell(rowIdx, 3));

        int col = 4;
        foreach (var ky in kyList)
        {
            var cell = ws.Cell(rowIdx, col);
            cell.Value = (double)(totals.TryGetValue(ky.Key, out var val) ? val : 0m);
            StyleSummaryCell(cell, true);
            col++;
        }

        var cTotal = ws.Cell(rowIdx, col);
        cTotal.Value = (double)(totals.TryGetValue("tongNam", out var totalVal) ? totalVal : 0m);
        StyleSummaryCell(cTotal, true);
    }

    private static void AddTop5TheoKySheet(XLWorkbook wb, BaoCaoPhanTichTheoKyDto data)
    {
        var limit = data.KyBaoCao == "nam" ? 10 : 5;
        var ws = wb.Worksheets.Add($"Top{limit}-Theo-Ky");
        SetupTitle(
            ws,
            $"TOP {limit} RIÊNG TỪNG KỲ — {data.NhanChiTieu.ToUpperInvariant()} (NĂM {data.Nam})",
            "Xếp hạng độc lập trên toàn bộ dữ liệu phù hợp của từng kỳ",
            5);

        WriteHeaders(ws, 5, ["Kỳ báo cáo", "Hạng", "Tên đối tượng", "Giá trị (VNĐ)", "Tổng toàn kỳ"]);

        int rowIdx = 6;
        foreach (var ky in data.Top5TheoKy)
        {
            if (ky.Items.Count == 0)
            {
                ws.Row(rowIdx).Height = 20;
                var c1 = ws.Cell(rowIdx, 1); c1.Value = ky.KyFullLabel; StyleDataCell(c1, false);
                var c2 = ws.Cell(rowIdx, 2); c2.Value = "-"; StyleDataCell(c2, false); c2.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
                var c3 = ws.Cell(rowIdx, 3); c3.Value = "Không phát sinh dữ liệu"; StyleDataCell(c3, false);
                var c4 = ws.Cell(rowIdx, 4); c4.Value = 0; StyleDataCell(c4, false, true);
                var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)ky.TongKy; StyleDataCell(c5, false, true);
                rowIdx++;
                continue;
            }

            for (int i = 0; i < ky.Items.Count; i++)
            {
                var item = ky.Items[i];
                bool isAlt = i % 2 == 1;
                ws.Row(rowIdx).Height = 20;

                var c1 = ws.Cell(rowIdx, 1); c1.Value = ky.KyFullLabel; StyleDataCell(c1, isAlt);
                var c2 = ws.Cell(rowIdx, 2); c2.Value = $"Top {item.Hang}"; StyleDataCell(c2, isAlt); c2.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
                var c3 = ws.Cell(rowIdx, 3); c3.Value = item.TenDoiTuong; StyleDataCell(c3, isAlt);
                var c4 = ws.Cell(rowIdx, 4); c4.Value = (double)item.GiaTri; StyleDataCell(c4, isAlt, true);
                var c5 = ws.Cell(rowIdx, 5); c5.Value = (double)ky.TongKy; StyleDataCell(c5, isAlt, true);
                rowIdx++;
            }
        }

        ws.Columns().AdjustToContents();
    }
}
