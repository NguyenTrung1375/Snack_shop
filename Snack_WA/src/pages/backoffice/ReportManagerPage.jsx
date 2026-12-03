import QuarterlySales from './QuarterlySales';
import React, { useState, useMemo } from 'react';
import { 
  Typography, 
  Card, 
  Table, 
  Row, 
  Col, 
  Statistic, 
  Space, 
  Button, 
  Tag, 
  Empty, 
  Tabs,
  DatePicker,
  Dropdown,
  message,
  Tooltip
} from 'antd';
import { 
  DollarCircleOutlined, 
  ShoppingOutlined, 
  FireOutlined, 
  ReloadOutlined, 
  TrophyOutlined, 
  CalendarOutlined,
  UserOutlined,
  AccountBookOutlined,
  RiseOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  DownloadOutlined,
  UpOutlined,
  EyeOutlined,
  TeamOutlined
} from '@ant-design/icons';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend
} from 'recharts';
import dayjs from 'dayjs';
import { 
  useThuChiTheoThang,
  useQuarterProfitReport,
  useDateRangeReport,
  useTopKhachHangReport,
  useTopProductsReport,
  useEmployeeQuarterReport
} from '../../features/reports/hooks';
import {
  exportReportExcel,
  exportReportPdf,
  downloadBlobFile
} from '../../features/reports/api';
import { formatVnd } from '../../shared/utils/formatters';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const renderRankBadge = (rank) => {
  if (rank === 1) return <Tag color="gold" style={{ fontWeight: 800 }}>🥇 Top 1</Tag>;
  if (rank === 2) return <Tag color="default" style={{ fontWeight: 800 }}>🥈 Top 2</Tag>;
  if (rank === 3) return <Tag color="volcano" style={{ fontWeight: 800 }}>🥉 Top 3</Tag>;
  return <Text strong style={{ color: '#64748b' }}>#{rank}</Text>;
};

/** Render nhãn trục Y đúng 1 hàng ngang, tự cắt "..." nếu dài quá */
const renderSingleLineYAxisTick = (maxChars = 22) => ({ x, y, payload }) => {
  const rawText = String(payload?.value || '');
  const displayText = rawText.length > maxChars
    ? `${rawText.slice(0, maxChars).trimEnd()}...`
    : rawText;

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

export default function ReportManagerPage() {
  const currentYear = new Date().getFullYear();

  // Tab State
  const [activeTab, setActiveTab] = useState('profit-quarter');

  // Date Range filter cho Ô Tổng quan (Phần trên)
  const [overviewDateRange, setOverviewDateRange] = useState([
    dayjs().startOf('year'),
    dayjs().endOf('day')
  ]);

  const overviewTuNgayIso = useMemo(() => {
    return overviewDateRange?.[0] ? overviewDateRange[0].startOf('day').toISOString() : undefined;
  }, [overviewDateRange]);

  const overviewDenNgayIso = useMemo(() => {
    return overviewDateRange?.[1] ? overviewDateRange[1].endOf('day').toISOString() : undefined;
  }, [overviewDateRange]);

  // Year filter for Tab 1 (Quarter report)
  const quarterYear = currentYear;

  // Global Date Range filter (áp dụng cho Tab 1, 2, 3, 4)
  const [dateRange, setDateRange] = useState([
    dayjs().startOf('year'),
    dayjs().endOf('day')
  ]);

  // Tab 4 "Xem tất cả xếp hạng" toggle & pagination
  const [showAllRanking, setShowAllRanking] = useState(false);
  const [allParams, setAllParams] = useState({ page: 1, pageSize: 10 });

  // Format date range ISO cho các Tab dưới
  const tuNgayIso = useMemo(() => {
    return dateRange?.[0] ? dateRange[0].startOf('day').toISOString() : undefined;
  }, [dateRange]);

  const denNgayIso = useMemo(() => {
    return dateRange?.[1] ? dateRange[1].endOf('day').toISOString() : undefined;
  }, [dateRange]);

  // --- API QUERIES ---
  // 1. Phần trên: Tổng quan Thu - Chi & Lợi nhuận
  const {
    data: thuChiThangData,
    isLoading: isLoadingThuChiThang,
    refetch: refetchThuChiThang
  } = useThuChiTheoThang({ 
    nam: overviewDateRange?.[0]?.year() || currentYear,
    tuNgay: overviewTuNgayIso,
    denNgay: overviewDenNgayIso
  });

  // 2. Tab 1: Thu - Chi - Lợi nhuận theo Quý
  const {
    data: quarterProfitData,
    isLoading: isLoadingQuarter,
    refetch: refetchQuarter
  } = useQuarterProfitReport({ 
    nam: dateRange?.[0] ? dateRange[0].year() : quarterYear,
    tuNgay: tuNgayIso,
    denNgay: denNgayIso
  });

  // 3. Tab 2: Doanh thu theo Khoảng ngày
  const {
    data: dateRangeData,
    isLoading: isLoadingDateRange,
    refetch: refetchDateRange
  } = useDateRangeReport({
    tuNgay: tuNgayIso,
    denNgay: denNgayIso
  });

  // 4. Tab 3: Toàn bộ Khách hàng xếp hạng theo chi tiêu (biểu đồ lấy Top 10, bảng phân trang full)
  const {
    data: topCustomersData,
    isLoading: isLoadingTopCustomers,
    refetch: refetchTopCustomers
  } = useTopKhachHangReport({
    tuNgay: tuNgayIso,
    denNgay: denNgayIso,
    top: 0
  });

  // 5. Tab 4: Top 10 Món bán chạy nhất
  const {
    data: top10ProductsData,
    isLoading: isLoadingTop10,
    refetch: refetchTop10
  } = useTopProductsReport({
    tuNgay: tuNgayIso,
    denNgay: denNgayIso,
    page: 1,
    pageSize: 10
  });

  // 6. Tab 4: Toàn bộ danh sách món (khi bấm xem tất cả xếp hạng)
  const {
    data: allProductsData,
    isLoading: isLoadingAllProducts,
    refetch: refetchAllProducts
  } = useTopProductsReport({
    tuNgay: tuNgayIso,
    denNgay: denNgayIso,
    page: allParams.page,
    pageSize: allParams.pageSize
  });

  // 7. Tab 5: Tiền Hóa đơn của Nhân viên theo Quý & Năm
  const {
    data: employeeQuarterData,
    isLoading: isLoadingEmployeeQuarter,
    refetch: refetchEmployeeQuarter
  } = useEmployeeQuarterReport({
    nam: dateRange?.[0] ? dateRange[0].year() : quarterYear,
    tuNgay: tuNgayIso,
    denNgay: denNgayIso
  });

  const handleRefreshAll = () => {
    refetchThuChiThang();
    refetchQuarter();
    refetchDateRange();
    refetchTopCustomers();
    refetchTop10();
    refetchEmployeeQuarter();
    if (showAllRanking) refetchAllProducts();
  };

  // --- CHART DATA PREPARATION ---
  // 1. Monthly Combo Chart Data
  const monthlyChartData = useMemo(() => {
    if (!thuChiThangData?.chiTiet) return [];
    return thuChiThangData.chiTiet.map(item => ({
      thang: `T${item.thang}`,
      thangFull: `Tháng ${item.thang}/${thuChiThangData.nam}`,
      thu: Number(item.thu) || 0,
      chi: Number(item.chi) || 0,
      loiNhuan: Number(item.loiNhuan) || 0,
      soDon: Number(item.soDon) || 0
    }));
  }, [thuChiThangData]);

  // 2. Tab 1: Quarter Grouped Bar Chart Data
  const quarterRows = quarterProfitData?.rows || [];
  const quarterChartData = useMemo(() => {
    const thuRow = quarterRows.find(r => r.maChiTieu === 'tong_thu') || {};
    const chiRow = quarterRows.find(r => r.maChiTieu === 'tong_chi') || {};
    const lnRow = quarterRows.find(r => r.maChiTieu === 'loi_nhuan') || {};
    return [
      { name: 'Quý 1 (Q1)', thu: Number(thuRow.q1) || 0, chi: Number(chiRow.q1) || 0, loiNhuan: Number(lnRow.q1) || 0 },
      { name: 'Quý 2 (Q2)', thu: Number(thuRow.q2) || 0, chi: Number(chiRow.q2) || 0, loiNhuan: Number(lnRow.q2) || 0 },
      { name: 'Quý 3 (Q3)', thu: Number(thuRow.q3) || 0, chi: Number(chiRow.q3) || 0, loiNhuan: Number(lnRow.q3) || 0 },
      { name: 'Quý 4 (Q4)', thu: Number(thuRow.q4) || 0, chi: Number(chiRow.q4) || 0, loiNhuan: Number(lnRow.q4) || 0 }
    ];
  }, [quarterRows]);

  // 3. Tab 2: Daily Bar Chart Data
  const dailyChartData = useMemo(() => {
    const list = dateRangeData?.doanhThuTheoNgay || [];
    return list.map(item => ({
      ngay: dayjs(item.ngay).format('DD/MM'),
      ngayFull: dayjs(item.ngay).format('DD/MM/YYYY'),
      doanhThu: Number(item.doanhThu) || 0,
      soHoaDon: item.soHoaDon || 0
    }));
  }, [dateRangeData]);

  // 4. Tab 3: Top 10 Customers Horizontal Chart Data
  const topCustomerChartData = useMemo(() => {
    if (!Array.isArray(topCustomersData)) return [];
    return topCustomersData
      .slice(0, 10)
      .reverse()
      .map(c => ({
        name: c.tenKhachHang,
        tongChiTieu: Number(c.tongChiTieu) || 0,
        soHoaDon: c.soHoaDon || 0,
        hang: c.hang
      }));
  }, [topCustomersData]);

  // 5. Tab 4: Top 10 Products Horizontal Chart Data
  const top10ProductsList = useMemo(() => {
    if (Array.isArray(top10ProductsData)) return top10ProductsData;
    if (top10ProductsData && Array.isArray(top10ProductsData.items)) return top10ProductsData.items;
    return [];
  }, [top10ProductsData]);

  const topProductsChartData = useMemo(() => {
    return [...top10ProductsList]
      .reverse()
      .map((p, idx) => ({
        name: p.tenSanPham,
        tongSoLuongBan: Number(p.tongSoLuongBan) || 0,
        tongDoanhThu: Number(p.tongDoanhThu) || 0,
        hang: top10ProductsList.length - idx
      }));
  }, [top10ProductsList]);

  // 6. Tab 5: Employee Quarter Grouped Bar Chart Data
  const employeeQuarterRows = employeeQuarterData?.items || [];
  const employeeQuarterChartData = useMemo(() => {
    return employeeQuarterRows.map(nv => ({
      name: nv.tenNhanVien,
      ma: nv.maDinhDanh,
      q1: Number(nv.q1) || 0,
      q2: Number(nv.q2) || 0,
      q3: Number(nv.q3) || 0,
      q4: Number(nv.q4) || 0,
      tongCong: Number(nv.tongCong) || 0
    }));
  }, [employeeQuarterRows]);

  // --- EXPORT HANDLERS ---
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const getTabLabel = (key) => {
    switch (key) {
      case 'profit-quarter':
        return `Thu - Chi Quý ${quarterYear}`;
      case 'date-range':
        return 'Doanh thu Khoảng ngày';
      case 'top-customer':
        return 'Top 10 Khách hàng';
      case 'top-products':
        return 'Top 10 Món bán chạy nhất';
      case 'employee-quarter':
        return 'Tiền HĐ Nhân viên theo Quý/Năm';
      default:
        return 'Báo cáo';
    }
  };

  const getExportParams = (tabKey) => {
    const key = tabKey || activeTab;
    const params = { loaiBaoCao: key };
    let tabName = 'BaoCao';

    params.tuNgay = tuNgayIso;
    params.denNgay = denNgayIso;

    if (key === 'profit-quarter') {
      params.nam = quarterYear;
      tabName = `ThuChi_Quy_${quarterYear}`;
    } else if (key === 'date-range') {
      tabName = `KhoangNgay_${dayjs(dateRange?.[0]).format('YYYYMMDD')}_${dayjs(dateRange?.[1]).format('YYYYMMDD')}`;
    } else if (key === 'top-customer') {
      params.loaiBaoCao = 'top-customer';
      tabName = 'Top10_KhachHang';
    } else if (key === 'top-products') {
      params.loaiBaoCao = 'top-products';
      tabName = 'Top10_SanPhamBanChay';
    } else if (key === 'employee-quarter') {
      params.nam = dateRange?.[0] ? dateRange[0].year() : quarterYear;
      tabName = `NhanVien_Quy_${params.nam}`;
    } else if (key === 'all') {
      params.nam = overviewDateRange?.[0]?.year() || currentYear;
      params.tuNgay = overviewTuNgayIso;
      params.denNgay = overviewDenNgayIso;
      tabName = `TongHop_SnackShop_${params.nam}`;
    }

    return { params, tabName };
  };

  const handleExport = async (format, isAll = false) => {
    const setLoading = format === 'excel' ? setExportingExcel : setExportingPdf;
    const exportFn = format === 'excel' ? exportReportExcel : exportReportPdf;
    const ext = format === 'excel' ? 'xlsx' : 'pdf';
    const label = format === 'excel' ? 'Excel' : 'PDF';

    try {
      setLoading(true);
      message.loading({ content: `Đang khởi tạo file ${label}...`, key: 'exportReportMsg', duration: 0 });

      const { params, tabName } = getExportParams(isAll ? 'all' : activeTab);
      const res = await exportFn(params);

      const fileName = `BaoCao_${tabName}_${dayjs().format('YYYYMMDD_HHmmss')}.${ext}`;
      downloadBlobFile(res.data, fileName);

      message.success({ content: `Xuất file ${label} thành công!`, key: 'exportReportMsg', duration: 2.5 });
    } catch (err) {
      console.error(`Lỗi khi xuất file ${label}:`, err);
      message.error({ content: `Không thể xuất file ${label}. Vui lòng thử lại!`, key: 'exportReportMsg', duration: 3 });
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // TABLE COLUMNS DEFINITION
  // ==========================================
  // Tab 1: Thu - Chi Quý Columns
  const quarterColumns = [
    {
      title: 'Chỉ tiêu',
      dataIndex: 'chiTieu',
      key: 'chiTieu',
      width: 220,
      fixed: 'left',
      render: (val, record) => {
        const isProfit = record.maChiTieu === 'loi_nhuan';
        const isThu = record.maChiTieu === 'tong_thu';
        return (
          <div style={{ fontWeight: isProfit ? 800 : 600, fontSize: isProfit ? '15px' : '14px', color: isProfit ? '#0284c7' : (isThu ? '#059669' : '#ea580c') }}>
            {isProfit && <RiseOutlined style={{ marginRight: 6 }} />}
            {isThu && <DollarCircleOutlined style={{ marginRight: 6 }} />}
            {!isProfit && !isThu && <AccountBookOutlined style={{ marginRight: 6 }} />}
            {val}
          </div>
        );
      }
    },
    {
      title: 'Quý 1 (Q1)',
      dataIndex: 'q1',
      key: 'q1',
      align: 'right',
      render: (val, record) => (
        <span style={{ fontWeight: record.maChiTieu === 'loi_nhuan' ? 700 : 500, whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </span>
      )
    },
    {
      title: 'Quý 2 (Q2)',
      dataIndex: 'q2',
      key: 'q2',
      align: 'right',
      render: (val, record) => (
        <span style={{ fontWeight: record.maChiTieu === 'loi_nhuan' ? 700 : 500, whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </span>
      )
    },
    {
      title: 'Quý 3 (Q3)',
      dataIndex: 'q3',
      key: 'q3',
      align: 'right',
      render: (val, record) => (
        <span style={{ fontWeight: record.maChiTieu === 'loi_nhuan' ? 700 : 500, whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </span>
      )
    },
    {
      title: 'Quý 4 (Q4)',
      dataIndex: 'q4',
      key: 'q4',
      align: 'right',
      render: (val, record) => (
        <span style={{ fontWeight: record.maChiTieu === 'loi_nhuan' ? 700 : 500, whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </span>
      )
    },
    {
      title: 'Tổng cộng (TC)',
      dataIndex: 'tongCong',
      key: 'tongCong',
      align: 'right',
      render: (val, record) => {
        const isProfit = record.maChiTieu === 'loi_nhuan';
        return (
          <span style={{ 
            fontWeight: 800, 
            fontSize: isProfit ? '15px' : '14px',
            color: isProfit ? (val >= 0 ? '#10b981' : '#ef4444') : '#1e293b',
            whiteSpace: 'nowrap'
          }}>
            {formatVnd(val)}
          </span>
        );
      }
    }
  ];

  // Tab 2: Date Range Columns
  const dateRangeInvoices = dateRangeData?.danhSachHoaDon || [];
  const dateRangeColumns = [
    {
      title: 'Số Hóa đơn',
      dataIndex: 'soHoaDon',
      key: 'soHoaDon',
      width: 140,
      render: (val) => <Tag color="blue" style={{ fontWeight: 700 }}>{val}</Tag>
    },
    {
      title: 'Mã Đơn hàng',
      dataIndex: 'maCodeDonHang',
      key: 'maCodeDonHang',
      width: 140,
      render: (val) => <Text code>{val}</Text>
    },
    {
      title: 'Khách hàng',
      dataIndex: 'tenKhachHang',
      key: 'tenKhachHang',
      render: (val) => <Text strong style={{ color: '#1e293b' }}>{val}</Text>
    },
    {
      title: 'Nhân viên lập HĐ',
      dataIndex: 'tenNhanVien',
      key: 'tenNhanVien',
      render: (val) => <Text type="secondary">{val || 'Hệ thống'}</Text>
    },
    {
      title: 'Ngày xuất HĐ',
      dataIndex: 'ngayXuatHoaDon',
      key: 'ngayXuatHoaDon',
      width: 170,
      render: (val) => (
        <span style={{ fontSize: '13px' }}>
          <CalendarOutlined style={{ marginRight: 5, color: '#ea580c' }} />
          {dayjs(val).format('DD/MM/YYYY HH:mm')}
        </span>
      )
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'tongTien',
      key: 'tongTien',
      align: 'right',
      width: 160,
      render: (val) => (
        <Text strong style={{ color: '#ef4444', fontSize: '14px', whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </Text>
      )
    }
  ];

  // Tab 3: Top 10 Customers Columns
  const customerColumns = [
    {
      title: 'Hạng',
      dataIndex: 'hang',
      key: 'hang',
      width: 90,
      align: 'center',
      render: renderRankBadge
    },
    {
      title: 'Khách hàng',
      dataIndex: 'tenKhachHang',
      key: 'tenKhachHang',
      ellipsis: { showTitle: false },
      render: (val) => (
        <Tooltip title={val}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
            <UserOutlined style={{ color: '#ea580c', flexShrink: 0 }} />
            <Text strong style={{ color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {val}
            </Text>
          </div>
        </Tooltip>
      )
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'soDienThoai',
      key: 'soDienThoai',
      width: 150,
      align: 'center',
      render: (val) => val ? <Text code>{val}</Text> : <Text type="secondary">N/A</Text>
    },
    {
      title: 'Số hóa đơn đã mua',
      dataIndex: 'soHoaDon',
      key: 'soHoaDon',
      width: 160,
      align: 'center',
      render: (val) => (
        <Tag color="cyan" style={{ fontWeight: 600 }}>
          {val} hóa đơn
        </Tag>
      )
    },
    {
      title: 'Tổng chi tiêu',
      dataIndex: 'tongChiTieu',
      key: 'tongChiTieu',
      align: 'right',
      width: 180,
      render: (val) => (
        <Text strong style={{ color: '#ea580c', fontSize: '14px', whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </Text>
      )
    }
  ];

  // Tab 4: Products Ranking Columns
  const buildProductColumns = (rankOffset = 0) => [
    {
      title: 'Hạng',
      key: 'rank',
      width: 85,
      align: 'center',
      render: (_, __, index) => renderRankBadge(rankOffset + index + 1)
    },
    { 
      title: 'Tên món ăn vặt', 
      dataIndex: 'tenSanPham', 
      key: 'tenSanPham',
      ellipsis: { showTitle: false },
      render: (text) => (
        <Tooltip title={text}>
          <Text strong style={{ color: '#1e293b', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {text}
          </Text>
        </Tooltip>
      )
    },
    { 
      title: 'Đã bán', 
      dataIndex: 'tongSoLuongBan', 
      key: 'tongSoLuongBan',
      width: 140,
      align: 'center',
      render: (val) => (
        <Tag color="volcano" icon={<FireOutlined />} style={{ fontWeight: 700, padding: '2px 8px', whiteSpace: 'nowrap' }}>
          {val || 0} món
        </Tag>
      )
    },
    { 
      title: 'Tổng doanh số', 
      dataIndex: 'tongDoanhThu', 
      key: 'tongDoanhThu',
      align: 'right',
      width: 180,
      render: (val) => (
        <Text strong style={{ color: '#ea580c', fontSize: '14px', whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </Text>
      )
    }
  ];

  const productTopColumns = buildProductColumns(0);
  const allProductColumns = buildProductColumns((allParams.page - 1) * allParams.pageSize);

  // Tab 5: Employee Quarter Columns
  const employeeQuarterColumns = [
    {
      title: 'Mã NV',
      dataIndex: 'maDinhDanh',
      key: 'maDinhDanh',
      width: 90,
      align: 'center',
      render: (val) => <Tag color="blue" style={{ fontWeight: 700 }}>{val}</Tag>
    },
    {
      title: 'Nhân viên',
      dataIndex: 'tenNhanVien',
      key: 'tenNhanVien',
      width: 210,
      fixed: 'left',
      render: (val) => (
        <Space>
          <UserOutlined style={{ color: '#ea580c' }} />
          <Text strong style={{ color: '#1e293b' }}>{val}</Text>
        </Space>
      )
    },
    {
      title: 'Quý 1 (Q1)',
      dataIndex: 'q1',
      key: 'q1',
      align: 'right',
      render: (val) => <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(val)}</span>
    },
    {
      title: 'Quý 2 (Q2)',
      dataIndex: 'q2',
      key: 'q2',
      align: 'right',
      render: (val) => <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(val)}</span>
    },
    {
      title: 'Quý 3 (Q3)',
      dataIndex: 'q3',
      key: 'q3',
      align: 'right',
      render: (val) => <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(val)}</span>
    },
    {
      title: 'Quý 4 (Q4)',
      dataIndex: 'q4',
      key: 'q4',
      align: 'right',
      render: (val) => <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(val)}</span>
    },
    {
      title: 'Tổng cộng (TC)',
      dataIndex: 'tongCong',
      key: 'tongCong',
      align: 'right',
      render: (val) => (
        <Text strong style={{ color: '#ea580c', fontSize: '14px', whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </Text>
      )
    }
  ];

  return (
    <div style={{ padding: 24, maxWidth: '100%', margin: '0 auto' }}>
      {/* ======================================================== */}
      {/* HEADER: Tiêu đề + Nút xuất Excel/PDF & Làm mới */}
      {/* ======================================================== */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: '#9a3412', fontWeight: 800 }}>
            📊 Báo cáo & Thống kê Kinh doanh
          </Title>
          <Text type="secondary">
            Phân tích số liệu doanh thu bán hàng thực tế, chi phí nhập hàng, lợi nhuận và xếp hạng các món ăn vặt
          </Text>
        </div>
        <Space wrap>
          {/* Nút Xuất Excel */}
          <Dropdown
            menu={{
              items: [
                {
                  key: 'current',
                  label: `Xuất bảng đang xem (${getTabLabel(activeTab)})`,
                  icon: <FileExcelOutlined style={{ color: '#16a34a' }} />,
                  onClick: () => handleExport('excel', false)
                },
                {
                  key: 'all',
                  label: 'Xuất toàn bộ báo cáo tổng hợp (Full Workbook đa sheet)',
                  icon: <DownloadOutlined style={{ color: '#ea580c' }} />,
                  onClick: () => handleExport('excel', true)
                }
              ]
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
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)' 
              }}
            >
              Xuất Excel
            </Button>
          </Dropdown>

          {/* Nút Xuất PDF */}
          <Dropdown
            menu={{
              items: [
                {
                  key: 'current',
                  label: `Xuất bảng đang xem (${getTabLabel(activeTab)})`,
                  icon: <FilePdfOutlined style={{ color: '#dc2626' }} />,
                  onClick: () => handleExport('pdf', false)
                },
                {
                  key: 'all',
                  label: 'Xuất toàn bộ báo cáo tổng hợp (Báo cáo PDF đầy đủ)',
                  icon: <DownloadOutlined style={{ color: '#ea580c' }} />,
                  onClick: () => handleExport('pdf', true)
                }
              ]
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
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)' 
              }}
            >
              Xuất PDF
            </Button>
          </Dropdown>

          <Button 
            type="primary"
            icon={<ReloadOutlined />} 
            onClick={handleRefreshAll} 
            loading={isLoadingThuChiThang || isLoadingQuarter || isLoadingDateRange || isLoadingTopCustomers || isLoadingTop10 || isLoadingEmployeeQuarter}
            style={{ borderRadius: 8, background: '#ea580c', borderColor: '#ea580c', fontWeight: 600 }}
          >
            Làm mới tất cả
          </Button>
        </Space>
      </div>

      {/* ======================================================== */}
      {/* PHẦN TRÊN: THỐNG KÊ TỔNG THU CHI & BIỂU ĐỒ 12 THÁNG */}
      {/* ======================================================== */}
      <Card
        bordered={false}
        style={{
          borderRadius: 16,
          boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)',
          marginBottom: 24,
          background: '#ffffff'
        }}
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <Space align="center">
              <RiseOutlined style={{ fontSize: 20, color: '#ea580c' }} />
              <div>
                <span style={{ fontSize: 16, fontWeight: 700, color: '#431407' }}>
                  Tổng quan Thu – Chi & Lợi nhuận
                </span>
                <span style={{ fontSize: 13, color: '#64748b', marginLeft: 8, fontWeight: 400 }}>
                  ({overviewDateRange?.[0] ? dayjs(overviewDateRange[0]).format('DD/MM/YYYY') : ''} – {overviewDateRange?.[1] ? dayjs(overviewDateRange[1]).format('DD/MM/YYYY') : ''})
                </span>
              </div>
            </Space>
            <Space wrap>
              <span style={{ fontSize: 13, color: '#64748b' }}>Khoảng ngày:</span>
              <RangePicker
                value={overviewDateRange}
                onChange={setOverviewDateRange}
                format="DD/MM/YYYY"
                allowClear={false}
                style={{ borderRadius: 8 }}
              />
              <Button 
                type="primary" 
                icon={<ReloadOutlined />} 
                onClick={() => refetchThuChiThang()}
                style={{ background: '#ea580c', borderColor: '#ea580c', borderRadius: 8 }}
              >
                Tra cứu
              </Button>
            </Space>
          </div>
        }
      >
        {/* 4 Cards KPI Thu - Chi - Lợi nhuận - Tổng đơn */}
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
                title="Tổng đơn đã hoàn thành"
                value={thuChiThangData?.tongDon || 0}
                prefix={<ShoppingOutlined style={{ color: '#9333ea' }} />}
                suffix="đơn"
                valueStyle={{ color: '#7e22ce', fontWeight: 700 }}
              />
            </Card>
          </Col>
        </Row>

        {/* Combo Chart: Cột nhóm (Thu vs Chi) & Đường (Lợi nhuận) */}
        <div style={{ marginTop: 10 }}>
          <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Text strong style={{ color: '#334155' }}>
              Biểu đồ tương quan Thu – Chi & Diễn biến Lợi nhuận ({overviewDateRange?.[0] ? dayjs(overviewDateRange[0]).format('DD/MM/YYYY') : ''} – {overviewDateRange?.[1] ? dayjs(overviewDateRange[1]).format('DD/MM/YYYY') : ''})
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              💡 Cột xanh lá: Tổng thu (HĐ) • Cột đỏ nhạt: Tổng chi (PNH) • Đường xanh dương: Lợi nhuận
            </Text>
          </div>
          <div style={{ width: '100%', height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyChartData} margin={{ top: 10, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="thang" stroke="#64748b" tick={{ fontSize: 12, fontWeight: 600 }} />
                <YAxis 
                  stroke="#64748b" 
                  tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`} 
                  tick={{ fontSize: 12 }} 
                />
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
        </div>
      </Card>

      {/* ======================================================== */}
      <QuarterlySales year={currentYear} />
      {/* PHẦN DƯỚI: 4 TAB BÁO CÁO CHI TIẾT (MỖI TAB ĐỀU CÓ BIỂU ĐỒ) */}
      {/* ======================================================== */}
      <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 16px rgba(124, 45, 18, 0.04)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          type="card"
          items={[
            // ==========================================
            // TAB 1: THU - CHI - LỢI NHUẬN THEO QUÝ & NĂM
            // ==========================================
            {
              key: 'profit-quarter',
              label: (
                <span style={{ fontWeight: 600 }}>
                  <RiseOutlined /> Thu - Chi & Lợi nhuận (Quý/Năm)
                </span>
              ),
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <Title level={4} style={{ margin: 0, color: '#431407' }}>
                        Thống kê Thu - Chi - Lợi nhuận theo Quý/Năm
                      </Title>
                      <Text type="secondary">
                        Thống kê tổng tiền Hóa đơn (Thu), Đơn nhập hàng (Chi) và Lợi nhuận thực tế theo từng Quý
                      </Text>
                    </div>
                    <Space wrap>
                      <span style={{ fontSize: 13, color: '#64748b' }}>Khoảng ngày:</span>
                      <RangePicker
                        value={dateRange}
                        onChange={setDateRange}
                        format="DD/MM/YYYY"
                        allowClear={false}
                        style={{ borderRadius: 8 }}
                      />
                      <Button 
                        type="primary" 
                        icon={<ReloadOutlined />} 
                        onClick={() => refetchQuarter()}
                        style={{ background: '#ea580c', borderColor: '#ea580c', borderRadius: 8 }}
                      >
                        Tra cứu
                      </Button>
                    </Space>
                  </div>

                  {/* Biểu đồ cột nhóm theo Quý */}
                  <div style={{ marginBottom: 24, padding: '16px 12px', background: '#fafaf9', borderRadius: 12, border: '1px solid #f5f5f4' }}>
                    <Text strong style={{ display: 'block', marginBottom: 8, color: '#44403c' }}>
                      📊 Biểu đồ cột nhóm Thu – Chi & Lợi nhuận theo 4 Quý ({dayjs(dateRange?.[0]).format('DD/MM/YYYY')} – {dayjs(dateRange?.[1]).format('DD/MM/YYYY')})
                    </Text>
                    <div style={{ width: '100%', height: 280 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={quarterChartData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" stroke="#64748b" tick={{ fontWeight: 600 }} />
                          <YAxis stroke="#64748b" tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`} />
                          <RechartsTooltip formatter={(val, name) => [formatVnd(val), name]} />
                          <Legend verticalAlign="top" height={36} />
                          <Bar dataKey="thu" name="Tổng thu (HĐ)" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={45} />
                          <Bar dataKey="chi" name="Tổng chi (PNH)" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={45} />
                          <Bar dataKey="loiNhuan" name="Lợi nhuận" fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={45} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Bảng ma trận dữ liệu */}
                  <Table
                    columns={quarterColumns}
                    dataSource={quarterRows}
                    rowKey="maChiTieu"
                    loading={isLoadingQuarter}
                    pagination={false}
                    bordered
                    scroll={{ x: 700 }}
                  />
                </div>
              )
            },

            // ==========================================
            // TAB 2: THỐNG KÊ THEO KHOẢNG NGÀY
            // ==========================================
            {
              key: 'date-range',
              label: (
                <span style={{ fontWeight: 600 }}>
                  <CalendarOutlined /> Doanh thu theo Khoảng ngày
                </span>
              ),
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <Title level={4} style={{ margin: 0, color: '#431407' }}>
                        Thống kê Tổng tiền Hóa đơn theo Khoảng Thời Gian
                      </Title>
                      <Text type="secondary">
                        Doanh thu chi tiết các ngày trong kỳ từ {dayjs(dateRange?.[0]).format('DD/MM/YYYY')} đến {dayjs(dateRange?.[1]).format('DD/MM/YYYY')}
                      </Text>
                    </div>
                    <Space wrap>
                      <span style={{ fontSize: 13, color: '#64748b' }}>Khoảng ngày:</span>
                      <RangePicker
                        value={dateRange}
                        onChange={setDateRange}
                        format="DD/MM/YYYY"
                        allowClear={false}
                        style={{ borderRadius: 8 }}
                      />
                      <Button 
                        type="primary" 
                        icon={<ReloadOutlined />} 
                        onClick={() => refetchDateRange()}
                        style={{ background: '#ea580c', borderColor: '#ea580c', borderRadius: 8 }}
                      >
                        Tra cứu
                      </Button>
                    </Space>
                  </div>

                  {/* 2 Summary Cards */}
                  <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                    <Col xs={24} sm={12}>
                      <Card size="small" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', borderRadius: 10 }}>
                        <Statistic
                          title="Tổng doanh thu hóa đơn trong kỳ"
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

                  {/* Biểu đồ cột Doanh thu theo ngày */}
                  <div style={{ marginBottom: 24, padding: '16px 12px', background: '#fafaf9', borderRadius: 12, border: '1px solid #f5f5f4' }}>
                    <Text strong style={{ display: 'block', marginBottom: 8, color: '#44403c' }}>
                      📈 Biểu đồ cột Doanh thu theo từng ngày
                    </Text>
                    <div style={{ width: '100%', height: 280 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dailyChartData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="ngay" stroke="#64748b" tick={{ fontSize: 12 }} />
                          <YAxis stroke="#64748b" tickFormatter={(val) => `${(val / 1000).toFixed(0)}k`} />
                          <RechartsTooltip 
                            formatter={(val, name) => [formatVnd(val), name]}
                            labelFormatter={(label, payload) => payload?.[0]?.payload?.ngayFull || label}
                          />
                          <Bar dataKey="doanhThu" name="Doanh thu" fill="#ea580c" radius={[4, 4, 0, 0]} maxBarSize={40} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Bảng danh sách hóa đơn */}
                  <Table
                    columns={dateRangeColumns}
                    dataSource={dateRangeInvoices}
                    rowKey="maHoaDon"
                    loading={isLoadingDateRange}
                    pagination={{ pageSize: 10 }}
                    bordered
                    scroll={{ x: 800 }}
                    locale={{ emptyText: <Empty description="Không có hóa đơn nào trong khoảng ngày đã chọn." /> }}
                  />
                </div>
              )
            },

            // ==========================================
            // TAB 3: TOP 10 KHÁCH HÀNG (BỎ NHÂN VIÊN)
            // ==========================================
            {
              key: 'top-customer',
              label: (
                <span style={{ fontWeight: 600 }}>
                  <TrophyOutlined /> Top 10 Khách hàng
                </span>
              ),
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <Title level={4} style={{ margin: 0, color: '#431407' }}>
                        🏆 Top 10 Khách hàng chi tiêu nhiều nhất
                      </Title>
                      <Text type="secondary">
                        Biểu đồ xếp hạng 10 khách hàng chi tiêu cao nhất & bảng thống kê đầy đủ tất cả khách hàng trong khoảng thời gian đã chọn
                      </Text>
                    </div>
                    <Space wrap>
                      <span style={{ fontSize: 13, color: '#64748b' }}>Khoảng ngày:</span>
                      <RangePicker
                        value={dateRange}
                        onChange={setDateRange}
                        format="DD/MM/YYYY"
                        allowClear={false}
                        style={{ borderRadius: 8 }}
                      />
                      <Button 
                        type="primary" 
                        icon={<ReloadOutlined />} 
                        onClick={() => refetchTopCustomers()}
                        style={{ background: '#ea580c', borderColor: '#ea580c', borderRadius: 8 }}
                      >
                        Tra cứu
                      </Button>
                    </Space>
                  </div>

                  {/* Biểu đồ thanh ngang Top 10 Khách hàng */}
                  <div style={{ marginBottom: 24, padding: '16px 12px', background: '#fafaf9', borderRadius: 12, border: '1px solid #f5f5f4' }}>
                    <Text strong style={{ display: 'block', marginBottom: 8, color: '#44403c' }}>
                      📊 Biểu đồ thanh ngang Xếp hạng Top 10 Khách hàng (Chi tiêu)
                    </Text>
                    <div style={{ width: '100%', height: 320 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart 
                          layout="vertical" 
                          data={topCustomerChartData} 
                          margin={{ top: 10, right: 30, bottom: 10, left: 10 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                          <XAxis type="number" stroke="#64748b" tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`} />
                          <YAxis
                            type="category"
                            dataKey="name"
                            stroke="#64748b"
                            width={180}
                            interval={0}
                            tick={renderSingleLineYAxisTick(22)}
                          />
                          <RechartsTooltip formatter={(val, name) => [formatVnd(val), name]} />
                          <Bar dataKey="tongChiTieu" name="Tổng chi tiêu" fill="#ea580c" radius={[0, 4, 4, 0]} maxBarSize={22} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Bảng danh sách Full Khách hàng (phân trang 10 khách/trang) */}
                  <div style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <Text strong style={{ color: '#44403c', fontSize: 14 }}>
                      📋 Danh sách chi tiêu toàn bộ khách hàng ({topCustomersData?.length || 0} khách hàng)
                    </Text>
                  </div>
                  <Table
                    columns={customerColumns}
                    dataSource={topCustomersData || []}
                    rowKey={(r) => r.maKhachHang || r.hang}
                    loading={isLoadingTopCustomers}
                    pagination={{
                      pageSize: 10,
                      showTotal: (total) => `Tổng ${total} khách hàng`,
                      showSizeChanger: true,
                      pageSizeOptions: ['10', '20', '50']
                    }}
                    bordered
                    scroll={{ x: 800 }}
                    locale={{ emptyText: <Empty description="Không có khách hàng nào phát sinh hóa đơn trong khoảng ngày đã chọn." /> }}
                    summary={() => {
                      if (!topCustomersData || topCustomersData.length === 0) return null;
                      const totalInvoices = topCustomersData.reduce((acc, cur) => acc + (cur.soHoaDon || 0), 0);
                      const totalSpend = topCustomersData.reduce((acc, cur) => acc + (Number(cur.tongChiTieu) || 0), 0);
                      return (
                        <Table.Summary.Row style={{ background: '#fff7ed', fontWeight: 800 }}>
                          <Table.Summary.Cell index={0} align="center">
                            <Tag color="orange" style={{ fontWeight: 800 }}>TC</Tag>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={1} colSpan={2}>
                            <span>Tổng cộng toàn bộ ({topCustomersData.length} khách hàng)</span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="center">
                            <Tag color="cyan" style={{ fontWeight: 700 }}>{totalInvoices} HĐ</Tag>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ color: '#ea580c', fontSize: '15px', whiteSpace: 'nowrap' }}>
                              {formatVnd(totalSpend)}
                            </span>
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      );
                    }}
                  />
                </div>
              )
            },

            // ==========================================
            // TAB 4: TOP 10 MÓN BÁN CHẠY NHẤT (+ XEM TẤT CẢ XẾP HẠNG)
            // ==========================================
            {
              key: 'top-products',
              label: (
                <span style={{ fontWeight: 600 }}>
                  <FireOutlined /> Top 10 Món bán chạy
                </span>
              ),
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <Title level={4} style={{ margin: 0, color: '#431407' }}>
                        🔥 Top 10 Món ăn vặt bán được nhiều nhất
                      </Title>
                      <Text type="secondary">
                        Thống kê số lượng bán và tổng doanh thu tích lũy của 10 món ăn vặt được ưa chuộng nhất
                      </Text>
                    </div>
                    <Space wrap>
                      <span style={{ fontSize: 13, color: '#64748b' }}>Khoảng ngày:</span>
                      <RangePicker
                        value={dateRange}
                        onChange={setDateRange}
                        format="DD/MM/YYYY"
                        allowClear={false}
                        style={{ borderRadius: 8 }}
                      />
                      <Button 
                        type="primary" 
                        icon={<ReloadOutlined />} 
                        onClick={() => {
                          refetchTop10();
                          if (showAllRanking) refetchAllProducts();
                        }}
                        style={{ background: '#ea580c', borderColor: '#ea580c', borderRadius: 8 }}
                      >
                        Tra cứu
                      </Button>
                    </Space>
                  </div>

                  {/* Biểu đồ thanh ngang Top 10 Món */}
                  <div style={{ marginBottom: 24, padding: '16px 12px', background: '#fafaf9', borderRadius: 12, border: '1px solid #f5f5f4' }}>
                    <Text strong style={{ display: 'block', marginBottom: 8, color: '#44403c' }}>
                      📊 Biểu đồ thanh ngang Xếp hạng Top 10 Món bán chạy nhất (Số lượng bán)
                    </Text>
                    <div style={{ width: '100%', height: 320 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart 
                          layout="vertical" 
                          data={topProductsChartData} 
                          margin={{ top: 10, right: 30, bottom: 10, left: 10 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                          <XAxis type="number" stroke="#64748b" />
                          <YAxis
                            type="category"
                            dataKey="name"
                            stroke="#64748b"
                            width={200}
                            interval={0}
                            tick={renderSingleLineYAxisTick(24)}
                          />
                          <RechartsTooltip 
                            formatter={(val, name, props) => {
                              if (name === 'Đã bán') {
                                return [`${val} phần (Doanh số: ${formatVnd(props?.payload?.tongDoanhThu)})`, name];
                              }
                              return [val, name];
                            }} 
                          />
                          <Bar dataKey="tongSoLuongBan" name="Đã bán" fill="#f97316" radius={[0, 4, 4, 0]} maxBarSize={22} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Bảng Top 10 món */}
                  <Table
                    columns={productTopColumns}
                    dataSource={top10ProductsList}
                    rowKey={(r, idx) => r.maSanPham || idx}
                    loading={isLoadingTop10}
                    pagination={false}
                    bordered
                    scroll={{ x: 750 }}
                  />

                  {/* Nút bấm Xem tất cả xếp hạng */}
                  <div style={{ marginTop: 16, textAlign: 'center' }}>
                    <Button
                      type="dashed"
                      size="large"
                      icon={showAllRanking ? <UpOutlined /> : <EyeOutlined />}
                      onClick={() => setShowAllRanking(!showAllRanking)}
                      style={{
                        borderColor: '#ea580c',
                        color: '#ea580c',
                        fontWeight: 600,
                        borderRadius: 8,
                        padding: '0 24px'
                      }}
                    >
                      {showAllRanking ? 'Thu gọn bảng xếp hạng' : '👀 Xem tất cả xếp hạng của các món ăn vặt'}
                    </Button>
                  </div>

                  {/* Bảng mở rộng hiển thị toàn bộ món ăn (phân trang) */}
                  {showAllRanking && (
                    <Card
                      title={
                        <Space>
                          <TrophyOutlined style={{ color: '#ea580c' }} />
                          <span>Bảng xếp hạng toàn bộ món ăn vặt (Tổng cộng {allProductsData?.totalCount || 0} món)</span>
                        </Space>
                      }
                      style={{ marginTop: 16, borderRadius: 12, border: '1px solid #fed7aa', background: '#fffaf5' }}
                    >
                      <Table
                        columns={allProductColumns}
                        dataSource={allProductsData?.items || []}
                        rowKey={(r, idx) => r.maSanPham || idx}
                        loading={isLoadingAllProducts}
                        bordered
                        pagination={{
                          current: allParams.page,
                          pageSize: allParams.pageSize,
                          total: allProductsData?.totalCount || 0,
                          showTotal: (total) => `Tổng ${total} món ăn vặt`,
                          onChange: (page, pageSize) => setAllParams({ page, pageSize }),
                          showSizeChanger: true,
                          pageSizeOptions: ['10', '20', '50']
                        }}
                      />
                    </Card>
                  )}
                </div>
              )
            },

            // ==========================================
            // TAB 5: TIỀN HÓA ĐƠN CỦA NHÂN VIÊN THEO QUÝ & NĂM
            // ==========================================
            {
              key: 'employee-quarter',
              label: (
                <span style={{ fontWeight: 600 }}>
                  <TeamOutlined /> Tiền HĐ Nhân viên (Quý/Năm)
                </span>
              ),
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <Title level={4} style={{ margin: 0, color: '#431407' }}>
                        👤 Thống kê Tiền Hóa đơn của Nhân viên theo Quý & Năm
                      </Title>
                      <Text type="secondary">
                        Tổng hợp doanh thu hóa đơn theo từng nhân viên chia theo 4 Quý ({dayjs(dateRange?.[0]).format('DD/MM/YYYY')} – {dayjs(dateRange?.[1]).format('DD/MM/YYYY')})
                      </Text>
                    </div>
                    <Space wrap>
                      <span style={{ fontSize: 13, color: '#64748b' }}>Khoảng ngày:</span>
                      <RangePicker
                        value={dateRange}
                        onChange={setDateRange}
                        format="DD/MM/YYYY"
                        allowClear={false}
                        style={{ borderRadius: 8 }}
                      />
                      <Button 
                        type="primary" 
                        icon={<ReloadOutlined />} 
                        onClick={() => refetchEmployeeQuarter()}
                        style={{ background: '#ea580c', borderColor: '#ea580c', borderRadius: 8 }}
                      >
                        Tra cứu
                      </Button>
                    </Space>
                  </div>

                  {/* Biểu đồ cột nhóm Tiền HĐ Nhân viên theo 4 Quý */}
                  <div style={{ marginBottom: 24, padding: '16px 12px', background: '#fafaf9', borderRadius: 12, border: '1px solid #f5f5f4' }}>
                    <Text strong style={{ display: 'block', marginBottom: 8, color: '#44403c' }}>
                      📊 Biểu đồ Tiền Hóa đơn Nhân viên theo 4 Quý ({dayjs(dateRange?.[0]).format('DD/MM/YYYY')} – {dayjs(dateRange?.[1]).format('DD/MM/YYYY')})
                    </Text>
                    <div style={{ width: '100%', height: 300 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={employeeQuarterChartData} margin={{ top: 10, right: 20, bottom: 20, left: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 12, fontWeight: 600 }} />
                          <YAxis stroke="#64748b" tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`} />
                          <RechartsTooltip formatter={(val, name) => [formatVnd(val), name]} />
                          <Legend verticalAlign="top" height={36} />
                          <Bar dataKey="q1" name="Quý 1 (Q1)" fill="#f97316" radius={[4, 4, 0, 0]} maxBarSize={32} />
                          <Bar dataKey="q2" name="Quý 2 (Q2)" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={32} />
                          <Bar dataKey="q3" name="Quý 3 (Q3)" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
                          <Bar dataKey="q4" name="Quý 4 (Q4)" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={32} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Bảng ma trận Tiền HĐ Nhân viên theo Quý */}
                  <Table
                    columns={employeeQuarterColumns}
                    dataSource={employeeQuarterRows}
                    rowKey={(r, idx) => r.maNhanVien || idx}
                    loading={isLoadingEmployeeQuarter}
                    pagination={false}
                    bordered
                    scroll={{ x: 850 }}
                    locale={{ emptyText: <Empty description="Không có dữ liệu hóa đơn nhân viên trong kỳ đã chọn." /> }}
                    summary={() => {
                      const tc = employeeQuarterData?.tongCongToanBo;
                      if (!tc || employeeQuarterRows.length === 0) return null;
                      return (
                        <Table.Summary.Row style={{ background: '#fff7ed', fontWeight: 800 }}>
                          <Table.Summary.Cell index={0} align="center">
                            <Tag color="orange" style={{ fontWeight: 800 }}>TC</Tag>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={1}>
                            <span>Tổng cộng toàn bộ</span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={2} align="right">
                            <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(tc.q1)}</span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(tc.q2)}</span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(tc.q3)}</span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(tc.q4)}</span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            <span style={{ color: '#ea580c', fontSize: '15px', whiteSpace: 'nowrap' }}>
                              {formatVnd(tc.tongCong)}
                            </span>
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      );
                    }}
                  />
                </div>
              )
            }
          ]}
        />
      </Card>
    </div>
  );
}
