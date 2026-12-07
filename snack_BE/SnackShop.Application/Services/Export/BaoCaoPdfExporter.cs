using System.Globalization;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SnackShop.Application.DTOs.BaoCao;

namespace SnackShop.Application.Services.Export;

public static class BaoCaoPdfExporter
{
    private static readonly CultureInfo VnCulture = new("vi-VN");

    static BaoCaoPdfExporter()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    private static string FormatMoney(decimal value) => string.Format(VnCulture, "{0:N0} ₫", value);

    public static byte[] ExportToPdf(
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
        var doc = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(20);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(x => x.FontFamily("Arial").FontSize(9).FontColor("#1E293B"));

                page.Header().Element(ComposeHeader);
                page.Content().Element(colContainer =>
                {
                    colContainer.Column(col =>
                    {
                        var isAll = string.IsNullOrEmpty(loaiBaoCao) || loaiBaoCao.Equals("all", StringComparison.OrdinalIgnoreCase);

                        if (isAll || loaiBaoCao!.Equals("phan-tich-theo-ky", StringComparison.OrdinalIgnoreCase))
                        {
                            if (phanTichTheoKyData != null)
                                ComposePhanTichTheoKySection(col, phanTichTheoKyData);
                        }

                        if (isAll || loaiBaoCao!.Equals("profit-quarter", StringComparison.OrdinalIgnoreCase))
                        {
                            if (thuChiData != null)
                                ComposeThuChiSection(col, thuChiData, targetYear);
                        }

                        if (isAll || loaiBaoCao!.Equals("date-range", StringComparison.OrdinalIgnoreCase))
                        {
                            if (khoangNgayData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeKhoangNgaySection(col, khoangNgayData, tuNgay, denNgay);
                            }
                        }

                        if (isAll || loaiBaoCao!.Equals("top-customer", StringComparison.OrdinalIgnoreCase) || loaiBaoCao!.Equals("customer", StringComparison.OrdinalIgnoreCase))
                        {
                            if (topKhData != null && topKhData.Count > 0)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeTopKhachHangSection(col, topKhData);
                            }
                            else if (khData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeDoiTuongSection(col, khData, "BÁO CÁO DOANH THU THEO KHÁCH HÀNG QUA CÁC NĂM", "Khách hàng (KH)");
                            }
                        }

                        if (isAll || loaiBaoCao!.Equals("employee", StringComparison.OrdinalIgnoreCase) || loaiBaoCao!.Equals("nhan_vien", StringComparison.OrdinalIgnoreCase))
                        {
                            if (nvData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeDoiTuongSection(col, nvData, "BÁO CÁO DOANH THU THEO NHÂN VIÊN QUA CÁC NĂM", "Nhân viên (NV)");
                            }
                        }

                        if (isAll || loaiBaoCao!.Equals("employee-quarter", StringComparison.OrdinalIgnoreCase))
                        {
                            if (nvQuyData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeNhanVienQuySection(col, nvQuyData, targetYear);
                            }
                        }

                        if (isAll || loaiBaoCao!.Equals("top-products", StringComparison.OrdinalIgnoreCase) || loaiBaoCao!.Equals("san-pham-ban-chay", StringComparison.OrdinalIgnoreCase))
                        {
                            if (topSpData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeTopSanPhamOnlySection(col, topSpData);
                            }
                        }

                        if (isAll || loaiBaoCao!.Equals("product-quarter", StringComparison.OrdinalIgnoreCase))
                        {
                            if (spQuyData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeSanPhamQuySection(col, spQuyData, targetYear);
                            }
                        }

                        if (isAll || loaiBaoCao!.Equals("thu-chi-thang", StringComparison.OrdinalIgnoreCase))
                        {
                            if (thuChiThangData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeThuChiThangSection(col, thuChiThangData, targetYear);
                            }
                        }

                        if (loaiBaoCao != null && loaiBaoCao.Equals("overview-month", StringComparison.OrdinalIgnoreCase))
                        {
                            if (thangData != null || topSpData != null)
                            {
                                if (isAll) col.Item().PageBreak();
                                ComposeOverviewMonthSection(col, thangData, topSpData, targetYear);
                            }
                        }

                        // Signature block
                        ComposeSignatures(col);
                    });
                });

                page.Footer().Element(ComposeFooter);
            });
        });

        return doc.GeneratePdf();
    }

    private static void ComposeHeader(IContainer container)
    {
        container.Column(col =>
        {
            col.Item().Row(row =>
            {
                row.RelativeItem(3).Column(c =>
                {
                    c.Item().Text("TIỆM ĂN VẶT SNACKSHOP").FontSize(13).Bold().FontColor("#EA580C");
                    c.Item().Text("Hệ thống Quản lý Bán Hàng & Báo cáo Thống kê").FontSize(8).FontColor("#64748B");
                    c.Item().Text("Địa chỉ: Khu vực Quản lý - SnackShop | Hotline: 0901 234 567").FontSize(8).FontColor("#64748B");
                });

                row.RelativeItem(2).AlignRight().Column(c =>
                {
                    c.Item().Text("BÁO CÁO KINH DOANH").FontSize(11).Bold().FontColor("#1E293B");
                    c.Item().Text($"Ngày in: {DateTime.Now:dd/MM/yyyy HH:mm}").FontSize(8).FontColor("#64748B");
                    c.Item().Text("Đơn vị tính: VNĐ").FontSize(8).Italic().FontColor("#64748B");
                });
            });

            col.Item().PaddingTop(4).PaddingBottom(10).LineHorizontal(1).LineColor("#E2E8F0");
        });
    }

    private static void ComposeFooter(IContainer container)
    {
        container.Row(row =>
        {
            row.RelativeItem().Text("SnackShop - Hệ thống Báo cáo & Thống kê").FontSize(8).FontColor("#94A3B8");
            row.RelativeItem().AlignRight().Text(x =>
            {
                x.Span("Trang ").FontSize(8).FontColor("#94A3B8");
                x.CurrentPageNumber().FontSize(8).FontColor("#94A3B8");
                x.Span(" / ").FontSize(8).FontColor("#94A3B8");
                x.TotalPages().FontSize(8).FontColor("#94A3B8");
            });
        });
    }

    private static void ComposeSignatures(ColumnDescriptor col)
    {
        col.Item().PaddingTop(24).ShowEntire().Row(row =>
        {
            row.RelativeItem().AlignCenter().Column(c =>
            {
                c.Item().Text("NGƯỜI LẬP BIỂU").Bold().FontSize(9);
                c.Item().Text("(Ký, ghi rõ họ tên)").Italic().FontSize(8).FontColor("#64748B");
                c.Item().PaddingTop(45).Text("......................................").FontColor("#CBD5E1");
            });

            row.RelativeItem().AlignCenter().Column(c =>
            {
                c.Item().Text("KẾ TOÁN TRƯỞNG").Bold().FontSize(9);
                c.Item().Text("(Ký, ghi rõ họ tên)").Italic().FontSize(8).FontColor("#64748B");
                c.Item().PaddingTop(45).Text("......................................").FontColor("#CBD5E1");
            });

            row.RelativeItem().AlignCenter().Column(c =>
            {
                c.Item().Text("GIÁM ĐỐC / QUẢN LÝ").Bold().FontSize(9);
                c.Item().Text("(Ký, đóng dấu)").Italic().FontSize(8).FontColor("#64748B");
                c.Item().PaddingTop(45).Text("......................................").FontColor("#CBD5E1");
            });
        });
    }

    private static IContainer TableHeaderCell(IContainer container)
    {
        return container
            .Background("#EA580C")
            .Border(1).BorderColor("#C2410C")
            .PaddingVertical(6)
            .PaddingHorizontal(4)
            .AlignCenter()
            .AlignMiddle();
    }

    private static IContainer TableDataCell(IContainer container, bool isAlt)
    {
        return container
            .Background(isAlt ? "#F8FAFC" : "#FFFFFF")
            .Border(1).BorderColor("#E2E8F0")
            .PaddingVertical(4)
            .PaddingHorizontal(4)
            .AlignMiddle();
    }

    private static IContainer TableSummaryCell(IContainer container)
    {
        return container
            .Background("#FFEDD5")
            .Border(1).BorderColor("#FDBA74")
            .PaddingVertical(5)
            .PaddingHorizontal(4)
            .AlignMiddle();
    }

    // 1. THU - CHI - LỢI NHUẬN
    private static void ComposeThuChiSection(ColumnDescriptor col, ThongKeThuChiLoiNhuanDto data, int year)
    {
        col.Item().PaddingBottom(4).Text($"1. MA TRẬN THU - CHI & LỢI NHUẬN THEO QUÝ (NĂM {year})")
            .FontSize(11).Bold().FontColor("#9A3412");

        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.RelativeColumn(3); // Chỉ tiêu
                cols.RelativeColumn(2); // Q1
                cols.RelativeColumn(2); // Q2
                cols.RelativeColumn(2); // Q3
                cols.RelativeColumn(2); // Q4
                cols.RelativeColumn(2); // TC
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("Chỉ tiêu").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 1 (Q1)").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 2 (Q2)").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 3 (Q3)").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 4 (Q4)").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng cộng (TC)").Bold().FontColor("#FFFFFF");
            });

            for (int i = 0; i < data.Rows.Count; i++)
            {
                var r = data.Rows[i];
                bool isAlt = i % 2 == 1;
                bool isProfit = r.MaChiTieu == "loi_nhuan";

                var t1 = table.Cell().Element(c => TableDataCell(c, isAlt)).Text(r.ChiTieu);
                if (isProfit) t1.Bold();

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(r.Q1));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(r.Q2));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(r.Q3));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(r.Q4));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(r.TongCong)).Bold();
            }
        });
    }

    // 2. KHOẢNG NGÀY
    private static void ComposeKhoangNgaySection(ColumnDescriptor col, ThongKeTheoKhoangNgayDto data, DateTime tuNgay, DateTime denNgay)
    {
        col.Item().PaddingBottom(4).Text($"2. THỐNG KÊ TỔNG TIỀN HÓA ĐƠN THEO KHOẢNG THỜI GIAN ({tuNgay:dd/MM/yyyy} - {denNgay:dd/MM/yyyy})")
            .FontSize(11).Bold().FontColor("#9A3412");

        col.Item().PaddingBottom(6).Row(row =>
        {
            row.RelativeItem().Text($"Tổng số hóa đơn: {data.TongSoHoaDon} đơn").Bold().FontColor("#2563EB");
            row.RelativeItem().AlignRight().Text($"Tổng doanh thu kỳ này: {FormatMoney(data.TongDoanhThu)}").Bold().FontColor("#16A34A");
        });

        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(30); // STT
                cols.RelativeColumn(2);  // Số HĐ
                cols.RelativeColumn(2);  // Mã đơn
                cols.RelativeColumn(3);  // Khách hàng
                cols.RelativeColumn(2.5f); // Nhân viên
                cols.RelativeColumn(2.5f); // Ngày xuất
                cols.RelativeColumn(2);  // Tổng tiền
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("STT").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Số Hóa Đơn").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Mã Đơn Hàng").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Khách Hàng").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Nhân Viên").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Ngày Xuất HĐ").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng Tiền").Bold().FontColor("#FFFFFF");
            });

            for (int i = 0; i < data.DanhSachHoaDon.Count; i++)
            {
                var hd = data.DanhSachHoaDon[i];
                bool isAlt = i % 2 == 1;

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text((i + 1).ToString());
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(hd.SoHoaDon).Bold();
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(hd.MaCodeDonHang);
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(hd.TenKhachHang);
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(string.IsNullOrEmpty(hd.TenNhanVien) ? "Hệ thống" : hd.TenNhanVien);
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text(hd.NgayXuatHoaDon.ToString("dd/MM/yyyy HH:mm"));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(hd.TongTien));
            }

            // Summary row
            table.Cell().ColumnSpan(6).Element(TableSummaryCell).AlignCenter().Text("TỔNG CỘNG").Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(data.TongDoanhThu)).Bold().FontColor("#9A3412");
        });
    }

    // 3. ĐỐI TƯỢNG (NHÂN VIÊN / KHÁCH HÀNG)
    private static void ComposeDoiTuongSection(ColumnDescriptor col, ThongKeDoiTuongTheoNamDto data, string title, string objHeader)
    {
        col.Item().PaddingBottom(4).Text(title).FontSize(11).Bold().FontColor("#9A3412");

        var years = data.DanhSachNam;
        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(45); // Mã
                cols.RelativeColumn(3.5f); // Tên
                foreach (var _ in years)
                    cols.RelativeColumn(2);
                cols.RelativeColumn(2.5f); // TC
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("Mã").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text(objHeader).Bold().FontColor("#FFFFFF");
                foreach (var yr in years)
                    header.Cell().Element(TableHeaderCell).Text($"Năm {yr}").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng cộng (TC)").Bold().FontColor("#FFFFFF");
            });

            for (int i = 0; i < data.Items.Count; i++)
            {
                var item = data.Items[i];
                bool isAlt = i % 2 == 1;

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text(item.MaDinhDanh).Bold();
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(item.TenDoiTuong);

                foreach (var yr in years)
                {
                    var val = item.DoanhThuTheoNam.TryGetValue(yr.ToString(), out var v) ? v : 0m;
                    table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(val));
                }

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(item.TongCong)).Bold();
            }

            if (data.TongCongToanBo != null)
            {
                table.Cell().Element(TableSummaryCell).AlignCenter().Text("TC").Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).Text("Tổng cộng toàn bộ").Bold().FontColor("#9A3412");

                foreach (var yr in years)
                {
                    var val = data.TongCongToanBo.DoanhThuTheoNam.TryGetValue(yr.ToString(), out var v) ? v : 0m;
                    table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(val)).Bold().FontColor("#9A3412");
                }

                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(data.TongCongToanBo.TongCong)).Bold().FontColor("#9A3412");
            }
        });
    }

    // 4. SẢN PHẨM THEO QUÝ
    private static void ComposeSanPhamQuySection(ColumnDescriptor col, ThongKeSanPhamTheoQuyDto data, int year)
    {
        var summary = data.TongCongToanBo == null
            ? ((decimal Q1, decimal Q2, decimal Q3, decimal Q4, decimal TongCong)?)null
            : (data.TongCongToanBo.Q1, data.TongCongToanBo.Q2, data.TongCongToanBo.Q3, data.TongCongToanBo.Q4, data.TongCongToanBo.TongCong);

        ComposeQuarterlyMatrixSection(
            col,
            $"DOANH SỐ MÓN ĂN VẶT THEO QUÝ (NĂM {year})",
            "Mã",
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

    private static void ComposeQuarterlyMatrixSection<T>(
        ColumnDescriptor col,
        string title,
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
        col.Item().PaddingBottom(4).Text(title).FontSize(11).Bold().FontColor("#9A3412");

        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(25);
                cols.ConstantColumn(40);
                cols.RelativeColumn(3.5f);
                cols.RelativeColumn(1.8f);
                cols.RelativeColumn(1.8f);
                cols.RelativeColumn(1.8f);
                cols.RelativeColumn(1.8f);
                cols.RelativeColumn(2.2f);
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("STT").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text(codeHeader).Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text(nameHeader).Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 1").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 2").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 3").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Quý 4").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng cộng (TC)").Bold().FontColor("#FFFFFF");
            });

            for (int i = 0; i < items.Count; i++)
            {
                var item = items[i];
                bool isAlt = i % 2 == 1;

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text((i + 1).ToString());
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text(getCode(item, i)).Bold();
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(getName(item));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(getQ1(item)));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(getQ2(item)));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(getQ3(item)));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(getQ4(item)));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(getTotal(item))).Bold();
            }

            if (summary.HasValue)
            {
                var s = summary.Value;
                table.Cell().Element(TableSummaryCell).AlignCenter().Text("TC").Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignCenter().Text("--").Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).Text("Tổng cộng toàn bộ").Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(s.Q1)).Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(s.Q2)).Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(s.Q3)).Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(s.Q4)).Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(s.TongCong)).Bold().FontColor("#9A3412");
            }
        });
    }

    // 5. THÁNG & TOP SẢN PHẨM
    private static void ComposeOverviewMonthSection(
        ColumnDescriptor col,
        List<DoanhThuTheoThangDto>? thangData,
        List<SanPhamBanChayDto>? topSpData,
        int year)
    {
        if (thangData != null && thangData.Count > 0)
        {
            col.Item().PaddingBottom(4).Text($"DOANH THU THEO TỪNG THÁNG (NĂM {year})").FontSize(11).Bold().FontColor("#9A3412");

            col.Item().PaddingBottom(12).Table(table =>
            {
                table.ColumnsDefinition(cols =>
                {
                    cols.ConstantColumn(30);
                    cols.RelativeColumn(3);
                    cols.RelativeColumn(2);
                    cols.RelativeColumn(3);
                    cols.RelativeColumn(3);
                });

                table.Header(header =>
                {
                    header.Cell().Element(TableHeaderCell).Text("STT").Bold().FontColor("#FFFFFF");
                    header.Cell().Element(TableHeaderCell).Text("Kỳ Báo Cáo (Tháng)").Bold().FontColor("#FFFFFF");
                    header.Cell().Element(TableHeaderCell).Text("Số Đơn Đã Giao").Bold().FontColor("#FFFFFF");
                    header.Cell().Element(TableHeaderCell).Text("Doanh Thu Thực Tế").Bold().FontColor("#FFFFFF");
                    header.Cell().Element(TableHeaderCell).Text("Giá Trị TB / Đơn").Bold().FontColor("#FFFFFF");
                });

                long totalOrders = 0;
                decimal totalRev = 0;

                for (int i = 0; i < thangData.Count; i++)
                {
                    var t = thangData[i];
                    bool isAlt = i % 2 == 1;
                    totalOrders += t.SoDon;
                    totalRev += t.DoanhThu;
                    var aov = t.SoDon > 0 ? t.DoanhThu / t.SoDon : 0;

                    table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text((i + 1).ToString());
                    table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text(t.Thang).Bold();
                    table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(t.SoDon.ToString());
                    table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(t.DoanhThu));
                    table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(aov));
                }

                table.Cell().ColumnSpan(2).Element(TableSummaryCell).AlignCenter().Text("TỔNG CỘNG").Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignRight().Text(totalOrders.ToString()).Bold().FontColor("#9A3412");
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(totalRev)).Bold().FontColor("#9A3412");
                var totalAov = totalOrders > 0 ? totalRev / totalOrders : 0;
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(totalAov)).Bold().FontColor("#9A3412");
            });
        }

        if (topSpData != null && topSpData.Count > 0)
        {
            ComposeTopSanPhamTable(col, topSpData, "TOP MÓN ĂN VẶT BÁN CHẠY NHẤT", topPadding: 8);
        }
    }

    // 6. TOP SẢN PHẨM RIÊNG
    private static void ComposeTopSanPhamOnlySection(ColumnDescriptor col, List<SanPhamBanChayDto> topSpData)
    {
        ComposeTopSanPhamTable(col, topSpData, "BẢNG XẾP HẠNG MÓN ĂN VẶT BÁN CHẠY NHẤT");
    }

    private static void ComposeTopSanPhamTable(ColumnDescriptor col, List<SanPhamBanChayDto> topSpData, string title, float topPadding = 0)
    {
        var titleItem = topPadding > 0 ? col.Item().PaddingTop(topPadding).PaddingBottom(4) : col.Item().PaddingBottom(4);
        titleItem.Text(title).FontSize(11).Bold().FontColor("#9A3412");

        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(40);
                cols.RelativeColumn(5);
                cols.RelativeColumn(2.5f);
                cols.RelativeColumn(3.5f);
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("Hạng").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tên Món Ăn Vặt").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Đã Bán").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng Doanh Số").Bold().FontColor("#FFFFFF");
            });

            for (int i = 0; i < topSpData.Count; i++)
            {
                var sp = topSpData[i];
                bool isAlt = i % 2 == 1;

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text($"#{i + 1}").Bold();
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(sp.TenSanPham);
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text($"{sp.TongSoLuongBan} phần");
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(sp.TongDoanhThu));
            }
        });
    }

    // 7. TOP KHÁCH HÀNG
    private static void ComposeTopKhachHangSection(ColumnDescriptor col, List<TopKhachHangDto> data)
    {
        col.Item().PaddingBottom(4).Text("BẢNG XẾP HẠNG TOP KHÁCH HÀNG CHI TIÊU NHIỀU NHẤT").FontSize(11).Bold().FontColor("#9A3412");

        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(40);
                cols.RelativeColumn(4);
                cols.RelativeColumn(3);
                cols.RelativeColumn(2.5f);
                cols.RelativeColumn(3.5f);
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("Hạng").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Khách Hàng").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Số Điện Thoại").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Số Hóa Đơn").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng Chi Tiêu").Bold().FontColor("#FFFFFF");
            });

            decimal totalSpend = 0;
            int totalInvoices = 0;

            for (int i = 0; i < data.Count; i++)
            {
                var item = data[i];
                bool isAlt = i % 2 == 1;
                totalSpend += item.TongChiTieu;
                totalInvoices += item.SoHoaDon;

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text($"#{item.Hang}").Bold();
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(item.TenKhachHang).Bold();
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text(item.SoDienThoai ?? "N/A");
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(item.SoHoaDon.ToString());
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(item.TongChiTieu));
            }

            table.Cell().ColumnSpan(3).Element(TableSummaryCell).AlignCenter().Text("TỔNG CỘNG").Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).AlignRight().Text(totalInvoices.ToString()).Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(totalSpend)).Bold().FontColor("#9A3412");
        });
    }

    // 8. THU CHI THÁNG
    private static void ComposeThuChiThangSection(ColumnDescriptor col, ThuChiTheoThangDto data, int year)
    {
        col.Item().PaddingBottom(4).Text($"BÁO CÁO TỔNG QUAN THU - CHI - LỢI NHUẬN THEO THÁNG (NĂM {year})").FontSize(11).Bold().FontColor("#9A3412");

        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(30);
                cols.RelativeColumn(2.5f);
                cols.RelativeColumn(2);
                cols.RelativeColumn(3);
                cols.RelativeColumn(3);
                cols.RelativeColumn(3);
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("STT").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Kỳ (Tháng)").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Số Đơn Giao").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng Thu").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng Chi").Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Lợi Nhuận").Bold().FontColor("#FFFFFF");
            });

            for (int i = 0; i < data.ChiTiet.Count; i++)
            {
                var item = data.ChiTiet[i];
                bool isAlt = i % 2 == 1;

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text((i + 1).ToString());
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text(!string.IsNullOrEmpty(item.NhanDayDu) ? item.NhanDayDu : $"Tháng {item.Thang:D2}/{year}").Bold();
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(item.SoDon.ToString());
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(item.Thu));
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(item.Chi));
                var cLn = table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(item.LoiNhuan));
                if (item.LoiNhuan < 0) cLn.FontColor("#EF4444");
            }

            table.Cell().ColumnSpan(2).Element(TableSummaryCell).AlignCenter().Text("TỔNG CỘNG").Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).AlignRight().Text(data.TongDon.ToString()).Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(data.TongThu)).Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(data.TongChi)).Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(data.LoiNhuan)).Bold().FontColor(data.LoiNhuan >= 0 ? "#15803D" : "#EF4444");
        });
    }

    // 9. TIỀN HÓA ĐƠN NHÂN VIÊN THEO QUÝ
    private static void ComposeNhanVienQuySection(ColumnDescriptor col, ThongKeNhanVienTheoQuyDto data, int year)
    {
        var periodLabel = data.TuNgay.HasValue && data.DenNgay.HasValue
            ? $"({data.TuNgay.Value:dd/MM/yyyy} – {data.DenNgay.Value:dd/MM/yyyy})"
            : $"(NĂM {year})";
        var summary = data.TongCongToanBo == null
            ? ((decimal Q1, decimal Q2, decimal Q3, decimal Q4, decimal TongCong)?)null
            : (data.TongCongToanBo.Q1, data.TongCongToanBo.Q2, data.TongCongToanBo.Q3, data.TongCongToanBo.Q4, data.TongCongToanBo.TongCong);

        ComposeQuarterlyMatrixSection(
            col,
            $"THỐNG KÊ TIỀN HÓA ĐƠN NHÂN VIÊN THEO QUÝ {periodLabel}",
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

    // 10. PHÂN TÍCH THEO KỲ (QUÝ / THÁNG)
    private static void ComposePhanTichTheoKySection(ColumnDescriptor col, BaoCaoPhanTichTheoKyDto data)
    {
        var objLabel = data.XemTheo switch
        {
            "nhan_vien" => "Nhân viên",
            "khach_hang" => "Khách hàng",
            _ => "Sản phẩm"
        };
        var columnPeriods = data.KyBaoCao == "nam" ? new List<KyBaoCaoMetaDto>() : data.KyList;
        var kyLabel = data.KyBaoCao switch { "nam" => "NĂM", "thang" => "12 THÁNG", _ => "4 QUÝ" };
        var fontSize = data.KyBaoCao == "thang" ? 7f : 8.5f;

        col.Item().PaddingBottom(4).Text($"{data.NhanChiTieu.ToUpperInvariant()} THEO {kyLabel} (NĂM {data.Nam})")
            .FontSize(11).Bold().FontColor("#9A3412");

        col.Item().PaddingBottom(12).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(28); // Hạng
                cols.RelativeColumn(data.KyBaoCao == "thang" ? 2.8f : 3.4f); // Tên đối tượng
                foreach (var _ in columnPeriods)
                    cols.RelativeColumn(data.KyBaoCao == "thang" ? 1.35f : 1.8f);
                cols.RelativeColumn(data.KyBaoCao == "thang" ? 1.6f : 2.1f); // Tổng năm
            });

            table.Header(header =>
            {
                header.Cell().Element(TableHeaderCell).Text("#").FontSize(fontSize).Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text(objLabel).FontSize(fontSize).Bold().FontColor("#FFFFFF");
                foreach (var ky in columnPeriods)
                    header.Cell().Element(TableHeaderCell).Text(ky.Label).FontSize(fontSize).Bold().FontColor("#FFFFFF");
                header.Cell().Element(TableHeaderCell).Text("Tổng năm").FontSize(fontSize).Bold().FontColor("#FFFFFF");
            });

            for (int i = 0; i < data.Items.Count; i++)
            {
                var item = data.Items[i];
                bool isAlt = i % 2 == 1;

                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignCenter().Text(item.Hang.ToString()).FontSize(fontSize);
                table.Cell().Element(c => TableDataCell(c, isAlt)).Text(item.TenDoiTuong).FontSize(fontSize);
                foreach (var ky in columnPeriods)
                {
                    var val = item.GiaTriTheoKy.GetValueOrDefault(ky.Key, 0m);
                    table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(val)).FontSize(fontSize);
                }
                table.Cell().Element(c => TableDataCell(c, isAlt)).AlignRight().Text(FormatMoney(item.TongNam)).FontSize(fontSize).Bold();
            }

            // Tổng hiển thị
            table.Cell().Element(TableSummaryCell).AlignCenter().Text("HT").FontSize(fontSize).Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).Text($"Tổng đang hiển thị ({data.Items.Count})").FontSize(fontSize).Bold().FontColor("#9A3412");
            foreach (var ky in columnPeriods)
            {
                var val = data.TongDangHienThi.GetValueOrDefault(ky.Key, 0m);
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(val)).FontSize(fontSize).Bold().FontColor("#9A3412");
            }
            table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(data.TongDangHienThi.GetValueOrDefault("tongNam", 0m))).FontSize(fontSize).Bold().FontColor("#9A3412");

            // Tổng toàn kỳ
            table.Cell().Element(TableSummaryCell).AlignCenter().Text("TC").FontSize(fontSize).Bold().FontColor("#9A3412");
            table.Cell().Element(TableSummaryCell).Text($"Tổng toàn kỳ ({data.TongSoDoiTuong})").FontSize(fontSize).Bold().FontColor("#9A3412");
            foreach (var ky in columnPeriods)
            {
                var val = data.TongToanKy.GetValueOrDefault(ky.Key, 0m);
                table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(val)).FontSize(fontSize).Bold().FontColor("#9A3412");
            }
            table.Cell().Element(TableSummaryCell).AlignRight().Text(FormatMoney(data.TongToanKy.GetValueOrDefault("tongNam", 0m))).FontSize(fontSize).Bold().FontColor("#9A3412");
        });
    }
}
