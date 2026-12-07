import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Dropdown,
  Empty,
  Grid,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  AccountBookOutlined,
  BarChartOutlined,
  CalendarOutlined,
  DollarCircleOutlined,
  DownloadOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FireOutlined,
  ReloadOutlined,
  RiseOutlined,
  ShoppingOutlined,
  TrophyOutlined,
  UpOutlined,
} from '@ant-design/icons';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import dayjs from 'dayjs';
import {
  useDateRangeReport,
  usePeriodAnalysisReport,
  useQuarterProfitReport,
  useThuChiTheoThang,
  useTopProductsReport,
} from '../../features/reports/hooks';
import {
  downloadBlobFile,
  exportReportExcel,
  exportReportPdf,
} from '../../features/reports/api';
import { formatVnDateTime, formatVnd } from '../../shared/utils/formatters';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const XEM_THEO_OPTIONS = [
  { value: 'san_pham', label: 'Sản phẩm' },
  { value: 'nhan_vien', label: 'Nhân viên' },
  { value: 'khach_hang', label: 'Khách hàng' },
];

const KY_BAO_CAO_OPTIONS = [
  { value: 'nam', label: 'Năm' },
  { value: 'quy', label: 'Quý' },
  { value: 'thang', label: 'Tháng' },
];

const HIEN_THI_OPTIONS = [
  { value: 'top_10', label: 'Top 10' },
  { value: 'top_20', label: 'Top 20' },
  { value: 'tat_ca', label: 'Tất cả' },
];

const XEM_THEO_DESCRIPTIONS = {
  san_pham:
    'Tiền hàng theo sản phẩm: cộng số lượng × đơn giá đã chốt của các đơn đã giao có hóa đơn, tính theo ngày xuất hóa đơn.',
  nhan_vien:
    'Tiền hóa đơn theo nhân viên: cộng tổng tiền hóa đơn theo nhân viên xuất; hóa đơn thiếu nhân viên được gom vào "Chưa ghi nhận nhân viên".',
  khach_hang:
    'Tiền hóa đơn theo khách hàng: cộng tổng tiền hóa đơn qua đơn hàng liên quan, nhóm theo mã khách hàng (trùng tên vẫn tách dòng riêng).',
};

const renderRankBadge = (rank) => {
  if (rank === 1) return <Tag color="gold" style={{ fontWeight: 800, margin: 0 }}>#1</Tag>;
  if (rank === 2) return <Tag color="default" style={{ fontWeight: 800, margin: 0 }}>#2</Tag>;
  if (rank === 3) return <Tag color="volcano" style={{ fontWeight: 800, margin: 0 }}>#3</Tag>;
  return <Text strong style={{ color: '#64748b' }}>#{rank}</Text>;
};

const renderSingleLineYAxisTick = (maxChars = 22) => ({ x, y, payload }) => {
  const rawText = String(payload?.value || '');
  const displayText =
    rawText.length > maxChars ? `${rawText.slice(0, maxChars).trimEnd()}...` : rawText;

  return (
    <g transform={`translate(${x},${y})`}>
      <title>{rawText}</title>
      <text
        x={-6}
        y={0}
        dy={4}
        textAnchor="end"
        fill="#64748b"
        fontSize={12}
        fontWeight={600}
      >
        {displayText}
      </text>
    </g>
  );
};

const formatCompactMoneyAxis = (val) => {
  const num = Number(val) || 0;
  if (num === 0) return '0';
  if (Math.abs(num) >= 1_000_000) {
    const m = num / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(2).replace(/\.?0+$/, '')}tr`;
  }
  if (Math.abs(num) >= 1_000) {
    const k = num / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(2).replace(/\.?0+$/, '')}k`;
  }
  return new Intl.NumberFormat('vi-VN').format(Math.round(num));
};

function formatSoldUnits(quantity, unit) {
  return quantity.toLocaleString('vi-VN') + ' ' + (unit || 'sản phẩm');
}

function Top5Quantity({ item, xemTheo }) {
  if (item.soLuong == null) return null;
  const label = { san_pham: 'Đã bán', nhan_vien: 'Sản phẩm trên hóa đơn đã lập', khach_hang: 'Đã mua' }[xemTheo];
  return (
    <div style={{ fontSize: 12, marginTop: 4 }}>
      <div>{label}: <strong>{item.soLuong.toLocaleString('vi-VN')} {item.donViTinh || 'sản phẩm'}</strong></div>
      {item.soHoaDon != null && <div>Số hóa đơn: <strong>{item.soHoaDon.toLocaleString('vi-VN')}</strong></div>}
    </div>
  );
}

function Top5TooltipContent({ active, payload, metricLabel, xemTheo }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #fed7aa',
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: '0 6px 20px rgba(67, 20, 7, 0.12)',
        maxWidth: 260,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 3,
            background: item.mauSac,
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
        <Text strong style={{ fontSize: 13, color: '#431407' }}>
          #{item.hang} · {item.tenDoiTuong}
        </Text>
      </div>
      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 2 }}>{metricLabel}</div>
      <Text strong style={{ color: '#ea580c', fontSize: 14 }}>
        {formatVnd(item.giaTri)}
      </Text>
      <Top5Quantity item={item} xemTheo={xemTheo} />
    </div>
  );
}

export default function ReportManagerPage() {
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const isWide = Boolean(screens.xl);
  const currentYear = new Date().getFullYear();

  const yearOptions = useMemo(
    () =>
      Array.from({ length: 5 }, (_, idx) => {
        const y = currentYear - idx;
        return { value: y, label: `Năm ${y}` };
      }),
    [currentYear]
  );

  // Top-level Tab: Phân tích theo kỳ (chính), Thu - Chi - Lợi nhuận, Món bán chạy (số lượng), Khoảng ngày
  const [activeTab, setActiveTab] = useState('period-analysis');

  // --- STATE CHO TAB CHÍNH: PHÂN TÍCH THEO KỲ ---
  const [nam, setNam] = useState(currentYear);
  const [xemTheo, setXemTheo] = useState('san_pham');
  const [kyBaoCao, setKyBaoCao] = useState('quy');
  const [hienThi, setHienThi] = useState('top_10');
  const [selectedQuarterChart, setSelectedQuarterChart] = useState('all'); // 'all' | 'q1'..'q4'
  const [selectedMonthChart, setSelectedMonthChart] = useState('t1');
  const [selectedBarItem, setSelectedBarItem] = useState(null);

  const periodQueryParams = useMemo(
    () => ({ nam, xemTheo, kyBaoCao, hienThi }),
    [nam, xemTheo, kyBaoCao, hienThi]
  );

  const {
    data: analysisData,
    isLoading: isLoadingAnalysis,
    isFetching: isFetchingAnalysis,
    isError: isErrorAnalysis,
    error: errorAnalysis,
    refetch: refetchAnalysis,
  } = usePeriodAnalysisReport(periodQueryParams);

  // Tự chọn tháng mới nhất có dữ liệu khi chuyển sang chế độ Tháng hoặc đổi Năm / Đối tượng
  useEffect(() => {
    setSelectedBarItem(null);
    if (kyBaoCao === 'thang' && Array.isArray(analysisData?.top5TheoKy)) {
      const withData = [...analysisData.top5TheoKy]
        .reverse()
        .find((k) => Array.isArray(k.items) && k.items.length > 0);
      if (withData) {
        setSelectedMonthChart(withData.kyKey);
      } else {
        setSelectedMonthChart('t1');
      }
    }
  }, [kyBaoCao, nam, xemTheo, analysisData?.top5TheoKy]);

  // --- STATE CHO CÁC TAB HIỆN CÓ (Thu-Chi-Lợi nhuận, Món bán chạy theo số lượng, Khoảng ngày) ---
  const [overviewDateRange, setOverviewDateRange] = useState([
    dayjs().startOf('year'),
    dayjs().endOf('day'),
  ]);
  const [dateRange, setDateRange] = useState([
    dayjs().startOf('year'),
    dayjs().endOf('day'),
  ]);
  const [showAllRanking, setShowAllRanking] = useState(false);
  const [allParams, setAllParams] = useState({ page: 1, pageSize: 10 });

  const overviewTuNgayIso = useMemo(
    () => (overviewDateRange?.[0] ? overviewDateRange[0].format('YYYY-MM-DD') : undefined),
    [overviewDateRange]
  );
  const overviewDenNgayIso = useMemo(
    () => (overviewDateRange?.[1] ? overviewDateRange[1].format('YYYY-MM-DD') : undefined),
    [overviewDateRange]
  );
  const tuNgayIso = useMemo(
    () => (dateRange?.[0] ? dateRange[0].format('YYYY-MM-DD') : undefined),
    [dateRange]
  );
  const denNgayIso = useMemo(
    () => (dateRange?.[1] ? dateRange[1].format('YYYY-MM-DD') : undefined),
    [dateRange]
  );

  const {
    data: thuChiThangData,
    isLoading: isLoadingThuChiThang,
    refetch: refetchThuChiThang,
  } = useThuChiTheoThang({
    nam: overviewDateRange?.[0]?.year() || currentYear,
    tuNgay: overviewTuNgayIso,
    denNgay: overviewDenNgayIso,
  });

  const {
    data: quarterProfitData,
    isLoading: isLoadingQuarter,
    refetch: refetchQuarter,
  } = useQuarterProfitReport({
    nam: dateRange?.[0]?.year() || currentYear,
    tuNgay: tuNgayIso,
    denNgay: denNgayIso,
  });

  const {
    data: top10ProductsData,
    isLoading: isLoadingTop10,
    refetch: refetchTop10,
  } = useTopProductsReport({
    tuNgay: tuNgayIso,
    denNgay: denNgayIso,
    page: 1,
    pageSize: 10,
  });

  const {
    data: allProductsData,
    isLoading: isLoadingAllProducts,
    refetch: refetchAllProducts,
  } = useTopProductsReport({
    tuNgay: tuNgayIso,
    denNgay: denNgayIso,
    page: allParams.page,
    pageSize: allParams.pageSize,
  });

  const {
    data: dateRangeData,
    isLoading: isLoadingDateRange,
    refetch: refetchDateRange,
  } = useDateRangeReport({
    tuNgay: tuNgayIso,
    denNgay: denNgayIso,
  });

  const handleRefreshAll = () => {
    refetchAnalysis();
    refetchThuChiThang();
    refetchQuarter();
    refetchTop10();
    refetchDateRange();
    if (showAllRanking) refetchAllProducts();
  };

  // --- EXPORT HANDLERS ---
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const getTabLabel = (key) => {
    switch (key) {
      case 'period-analysis': {
        const objName =
          XEM_THEO_OPTIONS.find((o) => o.value === xemTheo)?.label || 'Sản phẩm';
        const kyName = KY_BAO_CAO_OPTIONS.find((option) => option.value === kyBaoCao).label;
        return `${objName} theo ${kyName} ${nam}`;
      }
      case 'profit-quarter':
        return 'Thu - Chi & Lợi nhuận';
      case 'top-products':
        return 'Món bán chạy (Số lượng)';
      case 'date-range':
        return 'Doanh thu khoảng ngày';
      default:
        return 'Báo cáo';
    }
  };

  const getExportParams = (isAll = false) => {
    if (isAll) {
      return {
        params: {
          loaiBaoCao: 'all',
          nam,
          xemTheo,
          kyBaoCao,
          hienThi,
          tuNgay: overviewTuNgayIso,
          denNgay: overviewDenNgayIso,
        },
        fileNamePrefix: `TongHop_SnackShop_${nam}`,
      };
    }

    if (activeTab === 'period-analysis') {
      return {
        params: {
          loaiBaoCao: 'phan-tich-theo-ky',
          nam,
          xemTheo,
          kyBaoCao,
          hienThi,
        },
        fileNamePrefix: `PhanTich_${xemTheo}_${kyBaoCao}_${nam}`,
      };
    }

    if (activeTab === 'profit-quarter') {
      return {
        params: {
          loaiBaoCao: 'profit-quarter',
          nam: dateRange?.[0]?.year() || currentYear,
          tuNgay: tuNgayIso,
          denNgay: denNgayIso,
        },
        fileNamePrefix: `ThuChi_LoiNhuan_${dateRange?.[0]?.year() || currentYear}`,
      };
    }

    if (activeTab === 'top-products') {
      return {
        params: {
          loaiBaoCao: 'top-products',
          tuNgay: tuNgayIso,
          denNgay: denNgayIso,
        },
        fileNamePrefix: `MonBanChay_SoLuong_${dayjs().format('YYYYMMDD')}`,
      };
    }

    return {
      params: {
        loaiBaoCao: 'date-range',
        tuNgay: tuNgayIso,
        denNgay: denNgayIso,
      },
      fileNamePrefix: `KhoangNgay_${tuNgayIso || ''}_${denNgayIso || ''}`,
    };
  };

  const handleExport = async (format, isAll = false) => {
    const setLoading = format === 'excel' ? setExportingExcel : setExportingPdf;
    const exportFn = format === 'excel' ? exportReportExcel : exportReportPdf;
    const ext = format === 'excel' ? 'xlsx' : 'pdf';
    const label = format === 'excel' ? 'Excel' : 'PDF';

    try {
      setLoading(true);
      message.loading({
        content: `Đang khởi tạo file ${label}...`,
        key: 'exportReportMsg',
        duration: 0,
      });
      const { params, fileNamePrefix } = getExportParams(isAll);
      const res = await exportFn(params);
      const fileName = `BaoCao_${fileNamePrefix}_${dayjs().format('YYYYMMDD_HHmmss')}.${ext}`;
      downloadBlobFile(res.data, fileName);
      message.success({
        content: `Xuất file ${label} thành công!`,
        key: 'exportReportMsg',
        duration: 2.5,
      });
    } catch (err) {
      message.error({
        content: err?.response?.data?.message || `Không thể xuất file ${label}. Vui lòng thử lại!`,
        key: 'exportReportMsg',
        duration: 3,
      });
    } finally {
      setLoading(false);
    }
  };

  // --- CỘT BẢNG PHÂN TÍCH THEO KỲ ---
  const objectColumnTitle =
    XEM_THEO_OPTIONS.find((o) => o.value === xemTheo)?.label || 'Đối tượng';
  const metricLabel = analysisData?.nhanChiTieu || 'Tiền hàng theo sản phẩm';
  const kyList = kyBaoCao === 'nam' ? [] : analysisData?.kyList || [];
  const analysisItems = analysisData?.items || [];

  const analysisColumns = useMemo(() => {
    const isMonthMode = kyBaoCao === 'thang';
    const cellFontSize = isMonthMode ? 13 : 12;
    const cols = [
      {
        title: 'Hạng',
        dataIndex: 'hang',
        key: 'hang',
        width: isMonthMode ? 64 : 48,
        align: 'center',
        fixed: isMonthMode ? 'left' : undefined,
        render: renderRankBadge,
      },
      {
        title: objectColumnTitle,
        dataIndex: 'tenDoiTuong',
        key: 'tenDoiTuong',
        width: isMonthMode ? 200 : 155,
        fixed: isMonthMode ? 'left' : undefined,
        ellipsis: { showTitle: false },
        render: (val, record) => {
          const detail = xemTheo === 'san_pham' && record.soLuongNam != null
            ? formatSoldUnits(record.soLuongNam, record.thongTinPhu)
            : record.thongTinPhu;
          return (
            <Tooltip
              title={
                <div>
                  <div>{val}</div>
                  {detail && <div>{detail}</div>}
                </div>
              }
            >
              <div style={{ overflow: 'hidden' }}>
                <Text
                  strong
                  style={{
                    color: record.maDoiTuong === 'chua_ghi_nhan' ? '#b45309' : '#1e293b',
                    fontSize: cellFontSize,
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {val}
                </Text>
                {detail && (
                  <Text
                    type="secondary"
                    style={{
                      fontSize: 11,
                      display: 'block',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {detail}
                  </Text>
                )}
              </div>
            </Tooltip>
          );
        },
      },
      ...kyList.map((ky) => ({
        title: ky.label,
        key: ky.key,
        align: 'right',
        width: isMonthMode ? 105 : 86,
        render: (_, record) => {
          const val = Number(record.giaTriTheoKy?.[ky.key] ?? 0);
          return (
            <span
              style={{
                whiteSpace: 'nowrap',
                fontSize: cellFontSize,
                color: val === 0 ? '#94a3b8' : '#1e293b',
                fontWeight: val === 0 ? 400 : 500,
              }}
            >
              {formatVnd(val)}
            </span>
          );
        },
      })),
      {
        title: 'Tổng năm',
        dataIndex: 'tongNam',
        key: 'tongNam',
        align: 'right',
        width: isMonthMode ? 135 : 98,
        render: (val) => (
          <Text strong style={{ color: '#ea580c', whiteSpace: 'nowrap', fontSize: cellFontSize }}>
            {formatVnd(val)}
          </Text>
        ),
      },
    ];
    return cols;
  }, [kyBaoCao, objectColumnTitle, kyList, xemTheo]);

  // --- DỮ LIỆU BIỂU ĐỒ TOP 5 RIÊNG TỪNG KỲ ---
  const top5Periods = analysisData?.top5TheoKy || [];

  const visibleQuarterCharts = useMemo(() => {
    if (kyBaoCao !== 'quy') return [];
    if (selectedQuarterChart === 'all') return top5Periods;
    return top5Periods.filter((p) => p.kyKey === selectedQuarterChart);
  }, [kyBaoCao, selectedQuarterChart, top5Periods]);

  const activePeriodChart = useMemo(() => {
    if (kyBaoCao === 'nam') return top5Periods.find((period) => period.kyKey === 'nam') || null;
    if (kyBaoCao !== 'thang') return null;
    return top5Periods.find((p) => p.kyKey === selectedMonthChart) || top5Periods[0] || null;
  }, [kyBaoCao, selectedMonthChart, top5Periods]);

  const legendItems = useMemo(() => {
    const sourcePeriods =
      kyBaoCao === 'quy'
        ? visibleQuarterCharts
        : activePeriodChart
          ? [activePeriodChart]
          : [];
    const seen = new Map();
    sourcePeriods.forEach((p) => {
      (p.items || []).forEach((item) => {
        if (!seen.has(item.maDoiTuong)) {
          seen.set(item.maDoiTuong, {
            maDoiTuong: item.maDoiTuong,
            tenDoiTuong: item.tenDoiTuong,
            mauSac: item.mauSac,
          });
        }
      });
    });
    return Array.from(seen.values());
  }, [kyBaoCao, visibleQuarterCharts, activePeriodChart]);

  // --- DỮ LIỆU CÁC TAB HIỆN CÓ ---
  const monthlyChartData = useMemo(() => {
    if (!thuChiThangData?.chiTiet) return [];
    return thuChiThangData.chiTiet.map((item) => ({
      thang: item.nhanHienThi || `T${item.thang}`,
      thangFull: item.nhanDayDu || `Tháng ${item.thang}/${thuChiThangData.nam}`,
      thu: Number(item.thu) || 0,
      chi: Number(item.chi) || 0,
      loiNhuan: Number(item.loiNhuan) || 0,
      soDon: Number(item.soDon) || 0,
    }));
  }, [thuChiThangData]);

  const quarterRows = quarterProfitData?.rows || [];
  const quarterChartData = useMemo(() => {
    const thuRow = quarterRows.find((r) => r.maChiTieu === 'tong_thu') || {};
    const chiRow = quarterRows.find((r) => r.maChiTieu === 'tong_chi') || {};
    const lnRow = quarterRows.find((r) => r.maChiTieu === 'loi_nhuan') || {};
    return [
      { name: 'Quý 1 (Q1)', thu: Number(thuRow.q1) || 0, chi: Number(chiRow.q1) || 0, loiNhuan: Number(lnRow.q1) || 0 },
      { name: 'Quý 2 (Q2)', thu: Number(thuRow.q2) || 0, chi: Number(chiRow.q2) || 0, loiNhuan: Number(lnRow.q2) || 0 },
      { name: 'Quý 3 (Q3)', thu: Number(thuRow.q3) || 0, chi: Number(chiRow.q3) || 0, loiNhuan: Number(lnRow.q3) || 0 },
      { name: 'Quý 4 (Q4)', thu: Number(thuRow.q4) || 0, chi: Number(chiRow.q4) || 0, loiNhuan: Number(lnRow.q4) || 0 },
    ];
  }, [quarterRows]);

  const top10ProductsList = useMemo(() => {
    if (Array.isArray(top10ProductsData)) return top10ProductsData;
    if (top10ProductsData && Array.isArray(top10ProductsData.items)) return top10ProductsData.items;
    return [];
  }, [top10ProductsData]);

  const topProductsChartData = useMemo(
    () =>
      [...top10ProductsList].reverse().map((p, idx) => ({
        name: p.tenSanPham,
        tongSoLuongBan: Number(p.tongSoLuongBan) || 0,
        tongDoanhThu: Number(p.tongDoanhThu) || 0,
        hang: top10ProductsList.length - idx,
      })),
    [top10ProductsList]
  );

  const dailyChartData = useMemo(() => {
    const list = dateRangeData?.doanhThuTheoNgay || [];
    return list.map((item) => ({
      ngay: dayjs(item.ngay).format('DD/MM'),
      ngayFull: dayjs(item.ngay).format('DD/MM/YYYY'),
      doanhThu: Number(item.doanhThu) || 0,
      soHoaDon: item.soHoaDon || 0,
    }));
  }, [dateRangeData]);

  const quarterColumns = [
    {
      title: 'Chỉ tiêu',
      dataIndex: 'chiTieu',
      key: 'chiTieu',
      width: 210,
      fixed: 'left',
      render: (val, record) => {
        const isProfit = record.maChiTieu === 'loi_nhuan';
        const isThu = record.maChiTieu === 'tong_thu';
        return (
          <div
            style={{
              fontWeight: isProfit ? 800 : 600,
              color: isProfit ? '#0284c7' : isThu ? '#059669' : '#ea580c',
            }}
          >
            {val}
          </div>
        );
      },
    },
    ...['q1', 'q2', 'q3', 'q4'].map((qKey, idx) => ({
      title: `Quý ${idx + 1} (Q${idx + 1})`,
      dataIndex: qKey,
      key: qKey,
      align: 'right',
      render: (val, record) => (
        <span style={{ fontWeight: record.maChiTieu === 'loi_nhuan' ? 700 : 500, whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </span>
      ),
    })),
    {
      title: 'Tổng cộng (TC)',
      dataIndex: 'tongCong',
      key: 'tongCong',
      align: 'right',
      render: (val, record) => {
        const isProfit = record.maChiTieu === 'loi_nhuan';
        return (
          <span
            style={{
              fontWeight: 800,
              color: isProfit ? (val >= 0 ? '#10b981' : '#ef4444') : '#1e293b',
              whiteSpace: 'nowrap',
            }}
          >
            {formatVnd(val)}
          </span>
        );
      },
    },
  ];

  const buildProductQtyColumns = (rankOffset = 0) => [
    {
      title: 'Hạng',
      key: 'rank',
      width: 80,
      align: 'center',
      render: (_, __, index) => renderRankBadge(rankOffset + index + 1),
    },
    {
      title: 'Tên món ăn vặt',
      dataIndex: 'tenSanPham',
      key: 'tenSanPham',
      ellipsis: { showTitle: false },
      render: (text) => (
        <Tooltip title={text}>
          <Text strong style={{ color: '#1e293b' }}>
            {text}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: 'Đã bán',
      dataIndex: 'tongSoLuongBan',
      key: 'tongSoLuongBan',
      width: 140,
      align: 'center',
      render: (val) => (
        <Tag color="volcano" icon={<FireOutlined />} style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
          {val || 0} món
        </Tag>
      ),
    },
    {
      title: 'Tổng tiền hàng',
      dataIndex: 'tongDoanhThu',
      key: 'tongDoanhThu',
      align: 'right',
      width: 170,
      render: (val) => (
        <Text strong style={{ color: '#ea580c', whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </Text>
      ),
    },
  ];

  const dateRangeColumns = [
    {
      title: 'Số hóa đơn',
      dataIndex: 'soHoaDon',
      key: 'soHoaDon',
      width: 140,
      render: (val) => <Tag color="blue" style={{ fontWeight: 700 }}>{val}</Tag>,
    },
    {
      title: 'Mã đơn hàng',
      dataIndex: 'maCodeDonHang',
      key: 'maCodeDonHang',
      width: 140,
      render: (val) => <Text code>{val}</Text>,
    },
    {
      title: 'Khách hàng',
      dataIndex: 'tenKhachHang',
      key: 'tenKhachHang',
      render: (val) => <Text strong>{val}</Text>,
    },
    {
      title: 'Nhân viên lập HĐ',
      dataIndex: 'tenNhanVien',
      key: 'tenNhanVien',
      render: (val) => <Text type="secondary">{val || 'Chưa ghi nhận nhân viên'}</Text>,
    },
    {
      title: 'Ngày xuất HĐ',
      dataIndex: 'ngayXuatHoaDon',
      key: 'ngayXuatHoaDon',
      width: 165,
      render: (val) => formatVnDateTime(val),
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'tongTien',
      key: 'tongTien',
      align: 'right',
      width: 155,
      render: (val) => (
        <Text strong style={{ color: '#c2410c', whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </Text>
      ),
    },
  ];

  const renderTop5PeriodCard = (period, chartHeight = 200) => {
    const items = (period?.items || []).map((item) => ({
      ...item,
      rankLabel: `#${item.hang}`,
    }));
    return (
      <div
        key={period.kyKey}
        style={{
          padding: 12,
          borderRadius: 12,
          border: '1px solid #ffedd5',
          background: '#fffaf5',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          <Text strong style={{ color: '#9a3412', fontSize: 13 }}>
            {period.kyFullLabel} — Top {period.kyKey === 'nam' ? 10 : 5}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Tổng kỳ: <strong style={{ color: '#431407' }}>{formatVnd(period.tongKy || 0)}</strong>
          </Text>
        </div>

        {items.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={`Không có dữ liệu ${period.kyLabel}`}
            style={{ margin: '18px 0' }}
          />
        ) : (
          <div style={{ width: '100%', height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffedd5" />
                <XAxis
                  dataKey="rankLabel"
                  tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }}
                  interval={0}
                  height={26}
                />
                <YAxis
                  tickFormatter={formatCompactMoneyAxis}
                  tickCount={4}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  width={56}
                />
                <RechartsTooltip content={<Top5TooltipContent metricLabel={metricLabel} xemTheo={analysisData?.xemTheo} />} />
                <Bar
                  dataKey="giaTri"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                  cursor="pointer"
                  onClick={(barData) => {
                    if (barData) {
                      setSelectedBarItem({
                        kyLabel: period.kyFullLabel,
                        ...(barData.payload ?? barData),
                      });
                    }
                  }}
                >
                  {items.map((entry) => (
                    <Cell key={`${period.kyKey}-${entry.maDoiTuong}`} fill={entry.mauSac} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ padding: 0, maxWidth: '100%', minWidth: 0, margin: '0 auto' }}>
      {/* ======================================================== */}
      {/* ĐẦU TRANG: TÊN BÁO CÁO + LÀM MỚI + XUẤT EXCEL/PDF */}
      {/* ======================================================== */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 18,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, color: '#9a3412', fontWeight: 800 }}>
            Báo cáo & Thống kê Kinh doanh
          </Title>
          <Text type="secondary">
            Theo dõi doanh số theo sản phẩm, nhân viên, khách hàng theo năm, quý hoặc tháng cùng Thu – Chi – Lợi nhuận
          </Text>
        </div>
        <Space wrap>
          <Dropdown
            menu={{
              items: [
                {
                  key: 'current',
                  label: `Xuất bảng đang xem (${getTabLabel(activeTab)})`,
                  icon: <FileExcelOutlined style={{ color: '#16a34a' }} />,
                  onClick: () => handleExport('excel', false),
                },
                {
                  key: 'all',
                  label: 'Xuất toàn bộ báo cáo tổng hợp (Full Workbook đa sheet)',
                  icon: <DownloadOutlined style={{ color: '#ea580c' }} />,
                  onClick: () => handleExport('excel', true),
                },
              ],
            }}
          >
            <Button
              icon={<FileExcelOutlined />}
              loading={exportingExcel}
              onClick={() => handleExport('excel', false)}
              style={{
                borderRadius: 8,
                borderColor: '#86efac',
                color: '#15803d',
                background: '#f0fdf4',
                fontWeight: 600,
              }}
            >
              Xuất Excel
            </Button>
          </Dropdown>

          <Dropdown
            menu={{
              items: [
                {
                  key: 'current',
                  label: `Xuất bảng đang xem (${getTabLabel(activeTab)})`,
                  icon: <FilePdfOutlined style={{ color: '#dc2626' }} />,
                  onClick: () => handleExport('pdf', false),
                },
                {
                  key: 'all',
                  label: 'Xuất toàn bộ báo cáo tổng hợp (Báo cáo PDF đầy đủ)',
                  icon: <DownloadOutlined style={{ color: '#ea580c' }} />,
                  onClick: () => handleExport('pdf', true),
                },
              ],
            }}
          >
            <Button
              icon={<FilePdfOutlined />}
              loading={exportingPdf}
              onClick={() => handleExport('pdf', false)}
              style={{
                borderRadius: 8,
                borderColor: '#fca5a5',
                color: '#b91c1c',
                background: '#fef2f2',
                fontWeight: 600,
              }}
            >
              Xuất PDF
            </Button>
          </Dropdown>

          <Button
            type="primary"
            icon={<ReloadOutlined />}
            onClick={handleRefreshAll}
            loading={
              isFetchingAnalysis ||
              isLoadingThuChiThang ||
              isLoadingQuarter ||
              isLoadingTop10 ||
              isLoadingDateRange
            }
            style={{ borderRadius: 8, background: '#ea580c', borderColor: '#ea580c', fontWeight: 600 }}
          >
            Làm mới
          </Button>
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        type="card"
        items={[
          // ==========================================
          // TAB 1 (MẶC ĐỊNH): PHÂN TÍCH THEO KỲ
          // ==========================================
          {
            key: 'period-analysis',
            label: (
              <span style={{ fontWeight: 600 }}>
                <BarChartOutlined /> Phân tích theo kỳ
              </span>
            ),
            children: (
              <div>
                {/* Bộ lọc: Năm | Xem theo | Kỳ báo cáo | Hiển thị */}
                <Card
                  bordered={false}
                  style={{
                    borderRadius: 14,
                    marginBottom: 16,
                    boxShadow: '0 2px 10px rgba(124, 45, 18, 0.04)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 16,
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Space wrap size={16}>
                      <div>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                          Năm
                        </Text>
                        <Select
                          value={nam}
                          onChange={setNam}
                          options={yearOptions}
                          style={{ width: 120 }}
                        />
                      </div>

                      <div>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                          Xem theo
                        </Text>
                        <Segmented
                          value={xemTheo}
                          onChange={setXemTheo}
                          options={XEM_THEO_OPTIONS}
                        />
                      </div>

                      <div>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                          Kỳ báo cáo
                        </Text>
                        <Segmented
                          value={kyBaoCao}
                          onChange={setKyBaoCao}
                          options={KY_BAO_CAO_OPTIONS}
                        />
                      </div>

                      <div>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                          Hiển thị
                        </Text>
                        <Segmented
                          value={hienThi}
                          onChange={setHienThi}
                          options={HIEN_THI_OPTIONS}
                        />
                      </div>
                    </Space>

                    <div style={{ textAlign: screens.md ? 'right' : 'left' }}>
                      <Tag color="orange" style={{ fontWeight: 700, fontSize: 13, padding: '4px 10px', margin: 0 }}>
                        {metricLabel}
                      </Tag>
                    </div>
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {XEM_THEO_DESCRIPTIONS[xemTheo]}
                    </Text>
                  </div>
                </Card>

                {isErrorAnalysis && (
                  <Alert
                    type="error"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="Không thể tải dữ liệu phân tích báo cáo"
                    description={errorAnalysis?.response?.data?.message || 'Lỗi kết nối máy chủ.'}
                    action={
                      <Button size="small" onClick={() => refetchAnalysis()}>
                        Thử lại
                      </Button>
                    }
                  />
                )}

                {/* Vùng chính: Bảng 60% bên trái, Biểu đồ Top 5 từng kỳ 40% bên phải (xếp dọc khi < 1200px) */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: isWide ? 'row' : 'column',
                    gap: 16,
                    alignItems: 'stretch',
                  }}
                >
                  {/* BẢNG THEO KỲ (60%) */}
                  <div style={{ flex: isWide ? '0 0 60%' : '1 1 100%', minWidth: 0 }}>
                    <Card
                      bordered={false}
                      style={{
                        borderRadius: 14,
                        boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)',
                        height: '100%',
                      }}
                      styles={{
                        body: {
                          padding: screens.md ? 14 : 10,
                        },
                      }}
                      title={
                        <Space wrap>
                          <span style={{ color: '#431407', fontWeight: 800 }}>
                            {metricLabel} — Năm {nam}
                          </span>
                          <Tag color="default">
                            Hiển thị {analysisItems.length}/{analysisData?.tongSoDoiTuong || 0}{' '}
                            {objectColumnTitle.toLowerCase()}
                          </Tag>
                        </Space>
                      }
                    >
                      <Table
                        columns={analysisColumns}
                        dataSource={analysisItems}
                        rowKey="maDoiTuong"
                        loading={isLoadingAnalysis || isFetchingAnalysis}
                        pagination={false}
                        bordered
                        size="small"
                        scroll={kyBaoCao === 'thang' ? { x: 1450 } : isWide ? undefined : { x: 640 }}
                        locale={{
                          emptyText: (
                            <Empty
                              description={`Không có dữ liệu ${objectColumnTitle.toLowerCase()} trong năm ${nam}`}
                            />
                          ),
                        }}
                        summary={() => {
                          if (!analysisItems.length) return null;
                          const displayedTotals = analysisData?.tongDangHienThi || {};
                          const fullTotals = analysisData?.tongToanKy || {};
                          const summaryFontSize = kyBaoCao === 'thang' ? 13 : 12;
                          return (
                            <>
                              <Table.Summary.Row style={{ background: '#fff7ed', fontWeight: 700 }}>
                                <Table.Summary.Cell index={0} align="center">
                                  <Tag color="orange" style={{ margin: 0, fontWeight: 700 }}>HT</Tag>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={1}>
                                  <Text strong style={{ color: '#9a3412', fontSize: summaryFontSize }}>
                                    Tổng đang hiển thị ({analysisItems.length})
                                  </Text>
                                </Table.Summary.Cell>
                                {kyList.map((ky, idx) => (
                                  <Table.Summary.Cell key={ky.key} index={idx + 2} align="right">
                                    <span style={{ whiteSpace: 'nowrap', color: '#9a3412', fontSize: summaryFontSize }}>
                                      {formatVnd(displayedTotals[ky.key] || 0)}
                                    </span>
                                  </Table.Summary.Cell>
                                ))}
                                <Table.Summary.Cell index={kyList.length + 2} align="right">
                                  <Text strong style={{ color: '#ea580c', whiteSpace: 'nowrap', fontSize: summaryFontSize }}>
                                    {formatVnd(displayedTotals.tongNam || 0)}
                                  </Text>
                                </Table.Summary.Cell>
                              </Table.Summary.Row>

                              <Table.Summary.Row style={{ background: '#ffedd5', fontWeight: 800 }}>
                                <Table.Summary.Cell index={0} align="center">
                                  <Tag color="volcano" style={{ margin: 0, fontWeight: 800 }}>TC</Tag>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={1}>
                                  <Text strong style={{ color: '#431407', fontSize: summaryFontSize }}>
                                    Tổng toàn kỳ ({analysisData?.tongSoDoiTuong || 0})
                                  </Text>
                                </Table.Summary.Cell>
                                {kyList.map((ky, idx) => (
                                  <Table.Summary.Cell key={ky.key} index={idx + 2} align="right">
                                    <span style={{ whiteSpace: 'nowrap', color: '#431407', fontSize: summaryFontSize }}>
                                      {formatVnd(fullTotals[ky.key] || 0)}
                                    </span>
                                  </Table.Summary.Cell>
                                ))}
                                <Table.Summary.Cell index={kyList.length + 2} align="right">
                                  <Text strong style={{ color: '#c2410c', fontSize: summaryFontSize, whiteSpace: 'nowrap' }}>
                                    {formatVnd(fullTotals.tongNam || 0)}
                                  </Text>
                                </Table.Summary.Cell>
                              </Table.Summary.Row>
                            </>
                          );
                        }}
                      />
                    </Card>
                  </div>

                  {/* BIỂU ĐỒ TOP 5 RIÊNG TỪNG KỲ (40%) */}
                  <div style={{ flex: isWide ? '0 0 calc(40% - 16px)' : '1 1 100%', minWidth: 0 }}>
                    <Card
                      bordered={false}
                      loading={isLoadingAnalysis}
                      style={{
                        borderRadius: 14,
                        boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)',
                        height: '100%',
                      }}
                      title={
                        <div>
                          <div style={{ color: '#431407', fontWeight: 800 }}>
                            {kyBaoCao === 'nam' ? 'Top 10 cả năm' : kyBaoCao === 'thang' ? 'Top 5 riêng từng tháng' : 'Top 5 riêng từng quý'}
                          </div>
                          <Text type="secondary" style={{ fontSize: 12, fontWeight: 400 }}>
                            Xếp hạng trên toàn bộ dữ liệu phù hợp (độc lập Top 10/20)
                          </Text>
                        </div>
                      }
                    >
                      {/* Bộ chọn kỳ trên biểu đồ */}
                      {kyBaoCao !== 'nam' && <div style={{ marginBottom: 12 }}>
                        {kyBaoCao === 'quy' ? (
                          <Segmented
                            block
                            value={selectedQuarterChart}
                            onChange={(val) => {
                              setSelectedQuarterChart(val);
                              setSelectedBarItem(null);
                            }}
                            options={[
                              { value: 'all', label: 'Tất cả Q1–Q4' },
                              { value: 'q1', label: 'Q1' },
                              { value: 'q2', label: 'Q2' },
                              { value: 'q3', label: 'Q3' },
                              { value: 'q4', label: 'Q4' },
                            ]}
                          />
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <Text strong style={{ fontSize: 13, color: '#431407' }}>
                              Chọn tháng xem Top 5:
                            </Text>
                            <Select
                              value={selectedMonthChart}
                              onChange={(val) => {
                                setSelectedMonthChart(val);
                                setSelectedBarItem(null);
                              }}
                              style={{ width: 170 }}
                              options={kyList.map((k) => ({
                                value: k.key,
                                label: k.fullLabel,
                              }))}
                            />
                          </div>
                        )}
                      </div>}

                      {selectedBarItem && (
                        <Alert
                          type="info"
                          showIcon
                          closable
                          onClose={() => setSelectedBarItem(null)}
                          style={{ marginBottom: 12 }}
                          message={
                            <span>
                              <strong>{selectedBarItem.kyLabel}</strong> · #{selectedBarItem.hang}:{' '}
                              <strong>{selectedBarItem.tenDoiTuong}</strong>
                            </span>
                          }
                          description={
                            <div>
                              <Text strong style={{ color: '#ea580c' }}>
                                {metricLabel}: {formatVnd(selectedBarItem.giaTri)}
                              </Text>
                              <Top5Quantity item={selectedBarItem} xemTheo={analysisData?.xemTheo} />
                            </div>
                          }
                        />
                      )}

                      {kyBaoCao === 'quy' ? (
                        <Row gutter={[12, 12]}>
                          {visibleQuarterCharts.map((period) => (
                            <Col
                              key={period.kyKey}
                              xs={24}
                              sm={selectedQuarterChart === 'all' ? 12 : 24}
                              xl={selectedQuarterChart === 'all' ? 12 : 24}
                            >
                              {renderTop5PeriodCard(
                                period,
                                selectedQuarterChart === 'all' ? 185 : 260
                              )}
                            </Col>
                          ))}
                        </Row>
                      ) : activePeriodChart ? (
                        <div>
                          {renderTop5PeriodCard(activePeriodChart, 250)}
                          {activePeriodChart.items?.length > 0 && (
                            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {activePeriodChart.items.map((item) => (
                                <div
                                  key={item.maDoiTuong}
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '6px 10px',
                                    borderRadius: 8,
                                    background: '#fffaf5',
                                    border: '1px solid #ffedd5',
                                  }}
                                >
                                  <Space size={8} style={{ minWidth: 0 }}>
                                    <span
                                      style={{
                                        width: 10,
                                        height: 10,
                                        borderRadius: 3,
                                        background: item.mauSac,
                                        display: 'inline-block',
                                        flexShrink: 0,
                                      }}
                                    />
                                    <Text strong>#{item.hang}</Text>
                                    <div style={{ minWidth: 0 }}>
                                      <Text ellipsis={{ tooltip: item.tenDoiTuong }}>{item.tenDoiTuong}</Text>
                                      {xemTheo === 'san_pham' && item.soLuong != null && (
                                        <div><Text type="secondary">{formatSoldUnits(item.soLuong, item.donViTinh)}</Text></div>
                                      )}
                                    </div>
                                  </Space>
                                  <Text strong style={{ color: '#ea580c', whiteSpace: 'nowrap', marginLeft: 8 }}>
                                    {formatVnd(item.giaTri)}
                                  </Text>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <Empty description={kyBaoCao === 'nam' ? 'Chưa có dữ liệu xếp hạng cả năm' : 'Chưa có dữ liệu Top 5'} />
                      )}

                      {/* Chú giải màu ổn định theo đối tượng */}
                      {legendItems.length > 0 && (
                        <div
                          style={{
                            marginTop: 14,
                            paddingTop: 10,
                            borderTop: '1px dashed #fed7aa',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '6px 12px',
                          }}
                        >
                          {legendItems.map((lg) => (
                            <Tooltip key={lg.maDoiTuong} title={lg.tenDoiTuong}>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  fontSize: 11,
                                  color: '#475569',
                                }}
                              >
                                <span
                                  style={{
                                    width: 9,
                                    height: 9,
                                    borderRadius: 2,
                                    background: lg.mauSac,
                                    display: 'inline-block',
                                    flexShrink: 0,
                                  }}
                                />
                                <span>
                                  {lg.tenDoiTuong.length > 22
                                    ? `${lg.tenDoiTuong.slice(0, 20)}…`
                                    : lg.tenDoiTuong}
                                </span>
                              </span>
                            </Tooltip>
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              </div>
            ),
          },

          // ==========================================
          // TAB 2: THU - CHI - LỢI NHUẬN (GIỮ NGUYÊN NGHIỆP VỤ HIỆN TẠI)
          // ==========================================
          {
            key: 'profit-quarter',
            label: (
              <span style={{ fontWeight: 600 }}>
                <RiseOutlined /> Thu – Chi – Lợi nhuận
              </span>
            ),
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <Card
                  bordered={false}
                  style={{ borderRadius: 14, boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)' }}
                  title={
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                      <Text strong style={{ fontSize: 16, color: '#431407' }}>
                        Tổng quan Thu – Chi & Lợi nhuận theo tháng
                      </Text>
                      <Space wrap>
                        <RangePicker
                          value={overviewDateRange}
                          onChange={setOverviewDateRange}
                          format="DD/MM/YYYY"
                          allowClear={false}
                        />
                        <Button
                          type="primary"
                          icon={<ReloadOutlined />}
                          onClick={() => refetchThuChiThang()}
                          style={{ background: '#ea580c', borderColor: '#ea580c' }}
                        >
                          Tra cứu
                        </Button>
                      </Space>
                    </div>
                  }
                >
                  <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', borderRadius: 12 }}>
                        <Statistic
                          title="Tổng Thu (Hóa đơn)"
                          value={thuChiThangData?.tongThu || 0}
                          prefix={<DollarCircleOutlined style={{ color: '#10b981' }} />}
                          formatter={formatVnd}
                          valueStyle={{ color: '#059669', fontWeight: 800 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ background: '#fef2f2', borderColor: '#fecaca', borderRadius: 12 }}>
                        <Statistic
                          title="Tổng Chi (Nhập hàng)"
                          value={thuChiThangData?.tongChi || 0}
                          prefix={<AccountBookOutlined style={{ color: '#ef4444' }} />}
                          formatter={formatVnd}
                          valueStyle={{ color: '#dc2626', fontWeight: 800 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ background: '#f0f9ff', borderColor: '#bae6fd', borderRadius: 12 }}>
                        <Statistic
                          title="Lợi nhuận (Thu - Chi)"
                          value={thuChiThangData?.loiNhuan || 0}
                          prefix={<RiseOutlined style={{ color: '#0284c7' }} />}
                          formatter={formatVnd}
                          valueStyle={{ color: (thuChiThangData?.loiNhuan || 0) >= 0 ? '#0284c7' : '#ef4444', fontWeight: 800 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} lg={6}>
                      <Card size="small" style={{ background: '#faf5ff', borderColor: '#e9d5ff', borderRadius: 12 }}>
                        <Statistic
                          title="Tổng đơn đã giao"
                          value={thuChiThangData?.tongDon || 0}
                          prefix={<ShoppingOutlined style={{ color: '#9333ea' }} />}
                          suffix="đơn"
                          valueStyle={{ color: '#7e22ce', fontWeight: 700 }}
                        />
                      </Card>
                    </Col>
                  </Row>

                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={monthlyChartData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="thang" stroke="#64748b" tick={{ fontSize: 12, fontWeight: 600 }} />
                        <YAxis stroke="#64748b" tickFormatter={formatCompactMoneyAxis} tick={{ fontSize: 12 }} />
                        <RechartsTooltip
                          formatter={(val, name) => [formatVnd(val), name]}
                          labelFormatter={(label, payload) => payload?.[0]?.payload?.thangFull || label}
                        />
                        <Legend verticalAlign="top" height={36} />
                        <Bar dataKey="thu" name="Tổng thu (HĐ)" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={36} />
                        <Bar dataKey="chi" name="Tổng chi (PNH)" fill="#f87171" radius={[4, 4, 0, 0]} maxBarSize={36} />
                        <Line type="monotone" dataKey="loiNhuan" name="Lợi nhuận" stroke="#0284c7" strokeWidth={3} dot={{ r: 4, fill: '#0284c7' }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card
                  bordered={false}
                  style={{ borderRadius: 14, boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)' }}
                  title={
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                      <Text strong style={{ fontSize: 16, color: '#431407' }}>
                        Ma trận Thu – Chi – Lợi nhuận theo Quý
                      </Text>
                      <Space wrap>
                        <RangePicker value={dateRange} onChange={setDateRange} format="DD/MM/YYYY" allowClear={false} />
                        <Button
                          type="primary"
                          icon={<ReloadOutlined />}
                          onClick={() => refetchQuarter()}
                          style={{ background: '#ea580c', borderColor: '#ea580c' }}
                        >
                          Tra cứu
                        </Button>
                      </Space>
                    </div>
                  }
                >
                  <div style={{ width: '100%', height: 260, marginBottom: 16 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={quarterChartData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#64748b" tick={{ fontWeight: 600 }} />
                        <YAxis stroke="#64748b" tickFormatter={formatCompactMoneyAxis} />
                        <RechartsTooltip formatter={(val, name) => [formatVnd(val), name]} />
                        <Legend verticalAlign="top" height={36} />
                        <Bar dataKey="thu" name="Tổng thu (HĐ)" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={45} />
                        <Bar dataKey="chi" name="Tổng chi (PNH)" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={45} />
                        <Bar dataKey="loiNhuan" name="Lợi nhuận" fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={45} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <Table
                    columns={quarterColumns}
                    dataSource={quarterRows}
                    rowKey="maChiTieu"
                    loading={isLoadingQuarter}
                    pagination={false}
                    bordered
                    scroll={{ x: 700 }}
                  />
                </Card>
              </div>
            ),
          },

          // ==========================================
          // TAB 3: MÓN BÁN CHẠY THEO SỐ LƯỢNG (GIỮ NGUYÊN NGHIỆP VỤ HIỆN TẠI)
          // ==========================================
          {
            key: 'top-products',
            label: (
              <span style={{ fontWeight: 600 }}>
                <FireOutlined /> Món bán chạy (Số lượng)
              </span>
            ),
            children: (
              <Card
                bordered={false}
                style={{ borderRadius: 14, boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <Title level={4} style={{ margin: 0, color: '#431407' }}>
                      Top 10 Món ăn vặt bán chạy theo số lượng
                    </Title>
                    <Text type="secondary">
                      Xếp hạng theo tổng số lượng món bán ra trong khoảng thời gian đã chọn
                    </Text>
                  </div>
                  <Space wrap>
                    <RangePicker value={dateRange} onChange={setDateRange} format="DD/MM/YYYY" allowClear={false} />
                    <Button
                      type="primary"
                      icon={<ReloadOutlined />}
                      onClick={() => {
                        refetchTop10();
                        if (showAllRanking) refetchAllProducts();
                      }}
                      style={{ background: '#ea580c', borderColor: '#ea580c' }}
                    >
                      Tra cứu
                    </Button>
                  </Space>
                </div>

                <div style={{ marginBottom: 20, padding: '16px 12px', background: '#fafaf9', borderRadius: 12, border: '1px solid #f5f5f4' }}>
                  <div style={{ width: '100%', height: 320 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart layout="vertical" data={topProductsChartData} margin={{ top: 10, right: 30, bottom: 10, left: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" stroke="#64748b" />
                        <YAxis
                          type="category"
                          dataKey="name"
                          stroke="#64748b"
                          width={180}
                          interval={0}
                          tick={renderSingleLineYAxisTick(22)}
                        />
                        <RechartsTooltip
                          formatter={(val, name, props) => {
                            if (name === 'Đã bán') {
                              return [`${val} món (Tiền hàng: ${formatVnd(props?.payload?.tongDoanhThu)})`, name];
                            }
                            return [val, name];
                          }}
                        />
                        <Bar dataKey="tongSoLuongBan" name="Đã bán" fill="#f97316" radius={[0, 4, 4, 0]} maxBarSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <Table
                  columns={buildProductQtyColumns(0)}
                  dataSource={top10ProductsList}
                  rowKey={(r, idx) => r.maSanPham || idx}
                  loading={isLoadingTop10}
                  pagination={false}
                  bordered
                  scroll={{ x: 640 }}
                />

                <div style={{ marginTop: 16, textAlign: 'center' }}>
                  <Button
                    type="dashed"
                    size="large"
                    icon={showAllRanking ? <UpOutlined /> : <EyeOutlined />}
                    onClick={() => setShowAllRanking(!showAllRanking)}
                    style={{ borderColor: '#ea580c', color: '#ea580c', fontWeight: 600 }}
                  >
                    {showAllRanking ? 'Thu gọn bảng xếp hạng' : 'Xem tất cả xếp hạng món ăn'}
                  </Button>
                </div>

                {showAllRanking && (
                  <Card
                    title={
                      <Space>
                        <TrophyOutlined style={{ color: '#ea580c' }} />
                        <span>Toàn bộ món ăn theo số lượng ({allProductsData?.totalCount || 0} món)</span>
                      </Space>
                    }
                    style={{ marginTop: 16, borderRadius: 12, border: '1px solid #fed7aa', background: '#fffaf5' }}
                  >
                    <Table
                      columns={buildProductQtyColumns((allParams.page - 1) * allParams.pageSize)}
                      dataSource={allProductsData?.items || []}
                      rowKey={(r, idx) => r.maSanPham || idx}
                      loading={isLoadingAllProducts}
                      bordered
                      scroll={{ x: 640 }}
                      pagination={{
                        current: allParams.page,
                        pageSize: allParams.pageSize,
                        total: allProductsData?.totalCount || 0,
                        showTotal: (total) => `Tổng ${total} món`,
                        onChange: (page, pageSize) => setAllParams({ page, pageSize }),
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50'],
                      }}
                    />
                  </Card>
                )}
              </Card>
            ),
          },

          // ==========================================
          // TAB 4: DOANH THU THEO KHOẢNG NGÀY
          // ==========================================
          {
            key: 'date-range',
            label: (
              <span style={{ fontWeight: 600 }}>
                <CalendarOutlined /> Theo khoảng ngày
              </span>
            ),
            children: (
              <Card bordered={false} style={{ borderRadius: 14, boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <Title level={4} style={{ margin: 0, color: '#431407' }}>
                      Thống kê hóa đơn theo khoảng ngày
                    </Title>
                    <Text type="secondary">
                      Từ {dayjs(dateRange?.[0]).format('DD/MM/YYYY')} đến {dayjs(dateRange?.[1]).format('DD/MM/YYYY')}
                    </Text>
                  </div>
                  <Space wrap>
                    <RangePicker value={dateRange} onChange={setDateRange} format="DD/MM/YYYY" allowClear={false} />
                    <Button
                      type="primary"
                      icon={<ReloadOutlined />}
                      onClick={() => refetchDateRange()}
                      style={{ background: '#ea580c', borderColor: '#ea580c' }}
                    >
                      Tra cứu
                    </Button>
                  </Space>
                </div>

                <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                  <Col xs={24} sm={12}>
                    <Card size="small" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', borderRadius: 10 }}>
                      <Statistic
                        title="Tổng tiền hóa đơn trong kỳ"
                        value={dateRangeData?.tongDoanhThu || 0}
                        formatter={formatVnd}
                        valueStyle={{ color: '#16a34a', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Card size="small" style={{ background: '#eff6ff', borderColor: '#bfdbfe', borderRadius: 10 }}>
                      <Statistic
                        title="Tổng số hóa đơn đã xuất"
                        value={dateRangeData?.tongSoHoaDon || 0}
                        suffix="hóa đơn"
                        valueStyle={{ color: '#2563eb', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                </Row>

                <div style={{ width: '100%', height: 260, marginBottom: 20 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyChartData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="ngay" stroke="#64748b" tick={{ fontSize: 12 }} />
                      <YAxis stroke="#64748b" tickFormatter={formatCompactMoneyAxis} />
                      <RechartsTooltip
                        formatter={(val, name) => [formatVnd(val), name]}
                        labelFormatter={(label, payload) => payload?.[0]?.payload?.ngayFull || label}
                      />
                      <Bar dataKey="doanhThu" name="Doanh thu hóa đơn" fill="#ea580c" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <Table
                  columns={dateRangeColumns}
                  dataSource={dateRangeData?.danhSachHoaDon || []}
                  rowKey="maHoaDon"
                  loading={isLoadingDateRange}
                  pagination={{ pageSize: 10 }}
                  bordered
                  scroll={{ x: 760 }}
                  locale={{ emptyText: <Empty description="Không có hóa đơn nào trong khoảng ngày đã chọn." /> }}
                />
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
