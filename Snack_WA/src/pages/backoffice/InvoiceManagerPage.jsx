import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Grid,
  Image,
  Input,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  CheckCircleOutlined,
  ClearOutlined,
  CloseOutlined,
  EyeOutlined,
  FileExcelOutlined,
  LinkOutlined,
  PrinterOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useInvoiceEmployees, useInvoices } from '../../features/orders/hooks';
import { exportInvoicesExcel, getInvoice } from '../../features/orders/api';
import { downloadBlobFile } from '../../features/reports/api';
import { formatVnDateTime, formatVnd } from '../../shared/utils/formatters';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const SORT_OPTIONS = [
  { value: 'ngay_xuat_desc', label: 'Ngày xuất mới nhất' },
  { value: 'ngay_xuat_asc', label: 'Ngày xuất cũ nhất' },
  { value: 'tong_tien_desc', label: 'Tổng tiền cao nhất' },
  { value: 'tong_tien_asc', label: 'Tổng tiền thấp nhất' },
];

const parseDateRangeFromSearchParams = (sp) => {
  const tuNgay = sp.get('tuNgay');
  const denNgay = sp.get('denNgay');
  if (tuNgay && denNgay) {
    const start = dayjs(tuNgay, 'YYYY-MM-DD', true);
    const end = dayjs(denNgay, 'YYYY-MM-DD', true);
    if (start.isValid() && end.isValid()) return [start, end];
  }
  return null;
};

const readStateFromSearchParams = (sp) => ({
  search: sp.get('search') || '',
  maNhanVien: sp.get('maNhanVien') || undefined,
  sortBy: sp.get('sortBy') || 'ngay_xuat_desc',
  dateRange: parseDateRangeFromSearchParams(sp),
  page: Math.max(1, Number(sp.get('page')) || 1),
  pageSize: Math.max(1, Number(sp.get('pageSize')) || 20),
  selected: sp.get('selected') || null,
});

export default function InvoiceManagerPage() {
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const isWide = Boolean(screens.xl);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlState = useMemo(() => readStateFromSearchParams(searchParams), [searchParams]);

  // Draft inputs synced with URL changes (for Back navigation / Reset)
  const [draft, setDraft] = useState(() => ({
    search: urlState.search,
    maNhanVien: urlState.maNhanVien,
    sortBy: urlState.sortBy,
    dateRange: urlState.dateRange,
  }));

  useEffect(() => {
    setDraft({
      search: urlState.search,
      maNhanVien: urlState.maNhanVien,
      sortBy: urlState.sortBy,
      dateRange: urlState.dateRange,
    });
  }, [urlState.search, urlState.maNhanVien, urlState.sortBy, urlState.dateRange]);

  const apiParams = useMemo(() => {
    const p = {
      page: urlState.page,
      pageSize: urlState.pageSize,
      sortBy: urlState.sortBy || 'ngay_xuat_desc',
    };
    if (urlState.search?.trim()) p.search = urlState.search.trim();
    if (urlState.maNhanVien) p.maNhanVien = urlState.maNhanVien;
    if (urlState.dateRange?.[0]) p.tuNgay = urlState.dateRange[0].format('YYYY-MM-DD');
    if (urlState.dateRange?.[1]) p.denNgay = urlState.dateRange[1].format('YYYY-MM-DD');
    return p;
  }, [urlState]);

  const { data, isLoading, isFetching, isError, error, refetch } = useInvoices(apiParams);
  const { data: employeeOptionsData } = useInvoiceEmployees();

  const employeeOptions = useMemo(() => {
    const base = [{ value: 'unassigned', label: 'Chưa ghi nhận nhân viên' }];
    if (Array.isArray(employeeOptionsData)) {
      employeeOptionsData.forEach((emp) => {
        if (emp?.maNhanVien) {
          base.push({
            value: emp.maNhanVien,
            label: emp.tenNhanVien || emp.maNhanVien,
          });
        }
      });
    }
    return base;
  }, [employeeOptionsData]);

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const detailRequest = useRef(0);
  const tableContainerRef = useRef(null);
  const rowRefs = useRef({});
  const lastFocusedInvoiceIdRef = useRef(null);

  const updateUrlParams = useCallback(
    (nextState, replace = false) => {
      const next = new URLSearchParams();
      if (nextState.search?.trim()) next.set('search', nextState.search.trim());
      if (nextState.maNhanVien) next.set('maNhanVien', nextState.maNhanVien);
      if (nextState.sortBy && nextState.sortBy !== 'ngay_xuat_desc') {
        next.set('sortBy', nextState.sortBy);
      }
      if (nextState.dateRange?.[0] && nextState.dateRange?.[1]) {
        next.set('tuNgay', nextState.dateRange[0].format('YYYY-MM-DD'));
        next.set('denNgay', nextState.dateRange[1].format('YYYY-MM-DD'));
      }
      if (nextState.page && nextState.page > 1) next.set('page', String(nextState.page));
      if (nextState.pageSize && nextState.pageSize !== 20) {
        next.set('pageSize', String(nextState.pageSize));
      }
      if (nextState.selected) next.set('selected', nextState.selected);
      setSearchParams(next, { replace });
    },
    [setSearchParams]
  );

  // Restore selected invoice when URL has ?selected=... (e.g. returning from original order)
  useEffect(() => {
    const selectedKey = urlState.selected;
    if (!selectedKey) {
      detailRequest.current++;
      setSelectedInvoice(null);
      setLoadingDetail(false);
      return;
    }

    const currentMatches =
      selectedInvoice &&
      (selectedInvoice.soHoaDon === selectedKey || selectedInvoice.maHoaDon === selectedKey);
    if (currentMatches && Array.isArray(selectedInvoice.chiTiets)) {
      return;
    }

    const fromList = (data?.items || []).find(
      (item) => item.soHoaDon === selectedKey || item.maHoaDon === selectedKey
    );
    if (fromList) {
      lastFocusedInvoiceIdRef.current = fromList.maHoaDon;
      setSelectedInvoice(fromList);
    }

    const request = ++detailRequest.current;
    setLoadingDetail(true);
    getInvoice(selectedKey)
      .then((detail) => {
        if (detail && request === detailRequest.current) {
          lastFocusedInvoiceIdRef.current = detail.maHoaDon;
          setSelectedInvoice(detail);
        }
      })
      .catch(() => {
        // Keep fromList fallback if any
      })
      .finally(() => {
        if (request === detailRequest.current) {
          setLoadingDetail(false);
        }
      });
  }, [urlState.selected, data?.items]);

  const closeDetail = useCallback(
    (restoreFocus = false) => {
      detailRequest.current++;
      const lastId = lastFocusedInvoiceIdRef.current;
      setSelectedInvoice(null);
      setLoadingDetail(false);
      updateUrlParams({ ...urlState, selected: null }, true);
      if (restoreFocus) {
        requestAnimationFrame(() => {
          const rowEl = lastId ? rowRefs.current[lastId] : null;
          if (rowEl && typeof rowEl.focus === 'function') {
            rowEl.focus();
          } else {
            tableContainerRef.current?.focus();
          }
        });
      }
    },
    [updateUrlParams, urlState]
  );

  useEffect(() => {
    if (!selectedInvoice) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeDetail(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedInvoice, closeDetail]);

  const handleApplyFilter = (overrideDraft) => {
    const nextDraft = overrideDraft || draft;
    updateUrlParams({
      ...urlState,
      search: nextDraft.search,
      maNhanVien: nextDraft.maNhanVien,
      sortBy: nextDraft.sortBy || 'ngay_xuat_desc',
      dateRange: nextDraft.dateRange,
      page: 1,
      selected: urlState.selected,
    });
  };

  const handleReset = () => {
    setDraft({
      search: '',
      maNhanVien: undefined,
      sortBy: 'ngay_xuat_desc',
      dateRange: null,
    });
    setSelectedInvoice(null);
    setSearchParams(new URLSearchParams());
  };

  const handleExportExcel = async () => {
    try {
      setExportingExcel(true);
      const exportParams = { ...apiParams };
      delete exportParams.page;
      delete exportParams.pageSize;
      const res = await exportInvoicesExcel(exportParams);
      const fileName = `HoaDon_SnackShop_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`;
      downloadBlobFile(res.data, fileName);
      message.success('Đã xuất danh sách hóa đơn ra Excel!');
    } catch (err) {
      message.error(err?.response?.data?.message || 'Không thể xuất file Excel. Vui lòng thử lại!');
    } finally {
      setExportingExcel(false);
    }
  };

  const showDetail = async (invoice) => {
    lastFocusedInvoiceIdRef.current = invoice.maHoaDon;
    const invoiceKey = invoice.soHoaDon || invoice.maHoaDon;
    if (selectedInvoice?.maHoaDon === invoice.maHoaDon && urlState.selected === invoiceKey) {
      return;
    }

    updateUrlParams({ ...urlState, selected: invoiceKey });
    const request = ++detailRequest.current;
    setSelectedInvoice(invoice);
    try {
      setLoadingDetail(true);
      if (invoiceKey) {
        const detail = await getInvoice(invoiceKey);
        if (detail && request === detailRequest.current) {
          setSelectedInvoice(detail);
        }
      }
    } catch {
      // Fallback to row record
    } finally {
      if (request === detailRequest.current) {
        setLoadingDetail(false);
      }
    }
  };

  const handleOpenOriginalOrder = () => {
    if (!selectedInvoice?.maDonHang) return;
    navigate(`/van-hanh/don-hang/${selectedInvoice.maDonHang}`, {
      state: {
        fromInvoice: true,
        returnTo: `${location.pathname}${location.search}`,
      },
    });
  };

  const escapeHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatReceiptVnd = (val) =>
    new Intl.NumberFormat('vi-VN').format(Math.round(Number(val) || 0)) + ' đ';

  const handlePrintInvoice = () => {
    if (!selectedInvoice) return;

    const items = selectedInvoice.chiTiets || [];
    const subTotal = items.reduce(
      (sum, item) =>
        sum + Number(item.thanhTien || (item.giaBan || item.donGia || 0) * item.soLuong),
      0
    );
    const phiShip = Number(selectedInvoice.phiVanChuyen || 0);
    const giamGia = Number(selectedInvoice.tienGiamGia || 0);
    const grandTotal = Number(
      selectedInvoice.tongTien ?? selectedInvoice.tongTienThanhToan ?? subTotal
    );

    const paymentMap = {
      cod: 'Tiền mặt (COD)',
      chuyen_khoan: 'Chuyển khoản',
      vi_dien_tu: 'Ví điện tử',
      the: 'Thẻ ngân hàng',
    };
    const pttt =
      paymentMap[selectedInvoice.phuongThucThanhToan] ||
      selectedInvoice.phuongThucThanhToan ||
      'COD';

    const itemsRowsHtml = items
      .map((item, idx) => {
        const unitPrice = Number(item.giaBan || item.donGia || 0);
        const lineTotal = Number(item.thanhTien || unitPrice * item.soLuong);
        return `
          <tr>
            <td class="col-name">${idx + 1}. ${escapeHtml(item.tenSanPham)}</td>
            <td class="col-qty">${item.soLuong}</td>
            <td class="col-price">${formatReceiptVnd(unitPrice)}</td>
            <td class="col-total">${formatReceiptVnd(lineTotal)}</td>
          </tr>
        `;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Hóa đơn ${escapeHtml(selectedInvoice.soHoaDon)}</title>
  <style>
    @page { margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px 0;
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #111;
      background: #fff;
      font-size: 12px;
      line-height: 1.45;
    }
    .receipt {
      width: 100%;
      max-width: 340px;
      margin: 0 auto;
      padding: 12px 14px;
    }
    .center { text-align: center; }
    .shop-name { font-size: 16px; font-weight: 800; letter-spacing: 0.4px; margin-bottom: 2px; }
    .shop-sub { font-size: 11px; color: #444; }
    .divider { border-top: 1px dashed #333; margin: 10px 0; }
    .title { font-size: 14px; font-weight: 800; text-transform: uppercase; margin: 4px 0 8px; }
    .meta { width: 100%; font-size: 11.5px; border-collapse: collapse; }
    .meta td { padding: 2px 0; vertical-align: top; }
    .meta td:first-child { color: #444; width: 92px; white-space: nowrap; }
    .meta td:last-child { font-weight: 600; text-align: right; word-break: break-word; }
    .items { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 4px; }
    .items th {
      border-top: 1px solid #111;
      border-bottom: 1px solid #111;
      padding: 5px 2px;
      font-weight: 700;
      text-align: left;
    }
    .items td { padding: 5px 2px; border-bottom: 1px dotted #ccc; vertical-align: top; }
    .col-qty, .items th.col-qty { text-align: center; width: 32px; }
    .col-price, .items th.col-price { text-align: right; white-space: nowrap; }
    .col-total, .items th.col-total { text-align: right; font-weight: 600; white-space: nowrap; }
    .summary { width: 100%; font-size: 12px; border-collapse: collapse; margin-top: 6px; }
    .summary td { padding: 3px 0; }
    .summary td:last-child { text-align: right; font-weight: 600; }
    .grand td {
      padding-top: 7px;
      border-top: 1.5px solid #111;
      font-size: 14px;
      font-weight: 800;
    }
    .footer { margin-top: 14px; text-align: center; font-size: 11.5px; color: #333; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="shop-name">SNACKSHOP</div>
      <div class="shop-sub">Thế Giới Ăn Vặt • TP. Hồ Chí Minh</div>
      <div class="divider"></div>
      <div class="title">Hóa Đơn Bán Hàng</div>
    </div>

    <table class="meta">
      <tr><td>Số hóa đơn:</td><td>${escapeHtml(selectedInvoice.soHoaDon)}</td></tr>
      <tr><td>Mã đơn hàng:</td><td>#${escapeHtml(selectedInvoice.maCodeDonHang || selectedInvoice.maDonHang?.slice(0, 8))}</td></tr>
      <tr><td>Ngày xuất:</td><td>${formatVnDateTime(selectedInvoice.ngayXuatHoaDon)}</td></tr>
      <tr><td>Nhân viên:</td><td>${escapeHtml(selectedInvoice.tenNhanVien || 'Chưa ghi nhận nhân viên')}</td></tr>
      <tr><td>Khách hàng:</td><td>${escapeHtml(selectedInvoice.tenKhachHang || 'Khách vãng lai')}</td></tr>
      ${selectedInvoice.sdtKhachHang ? `<tr><td>Điện thoại:</td><td>${escapeHtml(selectedInvoice.sdtKhachHang)}</td></tr>` : ''}
      ${selectedInvoice.diaChiGiaoHang ? `<tr><td>Địa chỉ:</td><td>${escapeHtml(selectedInvoice.diaChiGiaoHang)}</td></tr>` : ''}
      <tr><td>Thanh toán:</td><td>${escapeHtml(pttt)}</td></tr>
    </table>

    <div class="divider"></div>

    <table class="items">
      <thead>
        <tr>
          <th>Tên món</th>
          <th class="col-qty">SL</th>
          <th class="col-price">Đơn giá</th>
          <th class="col-total">T.Tiền</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRowsHtml || '<tr><td colspan="4" class="center">Không có món ăn</td></tr>'}
      </tbody>
    </table>

    <table class="summary">
      <tr><td>Tiền hàng (${items.length} món):</td><td>${formatReceiptVnd(subTotal || selectedInvoice.tongTien)}</td></tr>
      ${giamGia > 0 ? `<tr><td>Giảm giá voucher:</td><td>-${formatReceiptVnd(giamGia)}</td></tr>` : ''}
      <tr><td>Phí vận chuyển:</td><td>${phiShip > 0 ? formatReceiptVnd(phiShip) : 'Miễn phí'}</td></tr>
      <tr class="grand"><td>TỔNG CỘNG:</td><td>${formatReceiptVnd(grandTotal)}</td></tr>
    </table>

    <div class="divider"></div>
    <div class="footer">
      <div><strong>Cảm ơn quý khách đã ủng hộ SnackShop!</strong></div>
      <div>Hẹn gặp lại quý khách lần sau.</div>
    </div>
  </div>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const cleanup = () => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    iframe.contentWindow.onafterprint = cleanup;
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(cleanup, 1000);
    }, 150);
  };

  const hasActiveFilters = Boolean(
    urlState.search?.trim() ||
      urlState.maNhanVien ||
      urlState.dateRange?.[0] ||
      urlState.dateRange?.[1] ||
      (urlState.sortBy && urlState.sortBy !== 'ngay_xuat_desc')
  );

  const selectedEmployeeLabel = useMemo(() => {
    if (!urlState.maNhanVien) return null;
    const found = employeeOptions.find((e) => e.value === urlState.maNhanVien);
    return found?.label || urlState.maNhanVien;
  }, [urlState.maNhanVien, employeeOptions]);

  const columns = [
    {
      title: 'Số hóa đơn',
      dataIndex: 'soHoaDon',
      key: 'soHoaDon',
      width: 145,
      render: (val, record) => {
        const isSelected = selectedInvoice?.maHoaDon === record.maHoaDon;
        return (
          <Space orientation="vertical" size={2}>
            <Tag color="blue" style={{ fontWeight: 700, fontSize: 13, borderRadius: 6, margin: 0 }}>
              {val}
            </Tag>
            {isSelected && (
              <Tag color="orange" style={{ fontSize: 11, fontWeight: 700, borderRadius: 4, margin: 0 }}>
                <EyeOutlined /> Đang xem
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Mã đơn',
      dataIndex: 'maCodeDonHang',
      key: 'maCodeDonHang',
      width: 125,
      render: (val, record) => (
        <Text strong style={{ color: '#ea580c', whiteSpace: 'nowrap' }}>
          #{val || record.maDonHang?.slice(0, 8)}
        </Text>
      ),
    },
    {
      title: 'Ngày xuất',
      dataIndex: 'ngayXuatHoaDon',
      key: 'ngayXuatHoaDon',
      width: 135,
      render: (val) => (
        <span style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
          {formatVnDateTime(val)}
        </span>
      ),
    },
    {
      title: 'Khách hàng',
      key: 'khachHang',
      render: (_, record) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1e293b' }}>
            {record.tenKhachHang || 'Khách vãng lai'}
          </div>
          {record.sdtKhachHang && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.sdtKhachHang}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: 'Nhân viên xuất',
      dataIndex: 'tenNhanVien',
      key: 'tenNhanVien',
      width: 165,
      render: (val) => val || <Text type="secondary">Chưa ghi nhận nhân viên</Text>,
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'tongTien',
      key: 'tongTien',
      align: 'right',
      width: 140,
      render: (val, record) => {
        const total = val ?? record.tongTienThanhToan ?? 0;
        return (
          <Text strong style={{ color: '#c2410c', whiteSpace: 'nowrap' }}>
            {formatVnd(total)}
          </Text>
        );
      },
    },
  ];

  const itemColumns = [
    {
      title: 'Món ăn',
      dataIndex: 'tenSanPham',
      key: 'tenSanPham',
      render: (val, item) => (
        <Space>
          {item.hinhAnhDaiDien && (
            <Image
              src={item.hinhAnhDaiDien}
              width={40}
              height={40}
              style={{ borderRadius: 6, objectFit: 'cover' }}
            />
          )}
          <span style={{ fontWeight: 600, color: '#1e293b' }}>{val}</span>
        </Space>
      ),
    },
    {
      title: 'Đơn giá',
      dataIndex: 'giaBan',
      key: 'giaBan',
      align: 'right',
      render: (val, item) => (
        <span style={{ whiteSpace: 'nowrap' }}>{formatVnd(val || item.donGia || 0)}</span>
      ),
    },
    { title: 'SL', dataIndex: 'soLuong', key: 'soLuong', width: 56, align: 'center' },
    {
      title: 'Thành tiền',
      dataIndex: 'thanhTien',
      key: 'thanhTien',
      align: 'right',
      render: (val, item) => (
        <Text strong style={{ color: '#ea580c', whiteSpace: 'nowrap' }}>
          {formatVnd(val || (item.giaBan || item.donGia || 0) * item.soLuong)}
        </Text>
      ),
    },
  ];

  const renderDetailBody = () => {
    if (loadingDetail) {
      return (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Spin size="large" />
          <div style={{ marginTop: 14, color: '#64748b' }}>Đang tải chi tiết hóa đơn...</div>
        </div>
      );
    }

    if (!selectedInvoice) return null;

    const invoiceTotal =
      selectedInvoice.tongTien ?? selectedInvoice.tongTienThanhToan ?? 0;

    return (
      <div>
        {/* Đầu khung: Số hóa đơn, tổng thanh toán & hành động */}
        <div
          style={{
            background: '#fff7ed',
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid #fed7aa',
            marginBottom: 16,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 10,
            }}
          >
            <div>
              <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                Số hóa đơn #{selectedInvoice.soHoaDon}
              </Text>
              <Text strong style={{ fontSize: 20, color: '#c2410c' }}>
                {formatVnd(invoiceTotal)}
              </Text>
            </div>
            <Tag
              color="green"
              icon={<CheckCircleOutlined />}
              style={{ fontWeight: 700, padding: '2px 8px', margin: 0 }}
            >
              ĐÃ XUẤT
            </Tag>
          </div>
          <Space wrap style={{ paddingTop: 10, borderTop: '1px solid #fed7aa', width: '100%' }}>
            <Button
              icon={<PrinterOutlined />}
              onClick={handlePrintInvoice}
              disabled={loadingDetail}
              size="small"
            >
              In hóa đơn
            </Button>
            <Button
              type="primary"
              icon={<LinkOutlined />}
              onClick={handleOpenOriginalOrder}
              disabled={!selectedInvoice.maDonHang}
              size="small"
              style={{ background: '#ea580c', borderColor: '#ea580c' }}
            >
              Xem đơn hàng gốc
            </Button>
          </Space>
        </div>

        {/* Thông tin khách và người xuất */}
        <Descriptions
          title={
            <span style={{ color: '#431407', fontWeight: 700, fontSize: 13 }}>
              Thông tin chứng từ
            </span>
          }
          bordered
          size="small"
          column={{ xs: 1, sm: 2 }}
          style={{ marginBottom: 16 }}
        >
          <Descriptions.Item label="Số hóa đơn">
            <Tag color="blue" style={{ fontWeight: 700 }}>
              {selectedInvoice.soHoaDon}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Mã đơn hàng">
            <strong style={{ color: '#ea580c' }}>
              #{selectedInvoice.maCodeDonHang || selectedInvoice.maDonHang?.slice(0, 8)}
            </strong>
          </Descriptions.Item>
          <Descriptions.Item label="Khách hàng">
            <Text strong>{selectedInvoice.tenKhachHang || 'Khách vãng lai'}</Text>
          </Descriptions.Item>
          <Descriptions.Item label="Số điện thoại">
            {selectedInvoice.sdtKhachHang ? (
              <a
                href={`tel:${selectedInvoice.sdtKhachHang}`}
                style={{ color: '#2563eb', fontWeight: 600 }}
              >
                {selectedInvoice.sdtKhachHang}
              </a>
            ) : (
              '—'
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Người xuất">
            {selectedInvoice.tenNhanVien || 'Chưa ghi nhận nhân viên'}
          </Descriptions.Item>
          <Descriptions.Item label="Ngày xuất">
            {formatVnDateTime(selectedInvoice.ngayXuatHoaDon, { withSeconds: true })}
          </Descriptions.Item>
          <Descriptions.Item label="Địa chỉ giao" span={2}>
            {selectedInvoice.diaChiGiaoHang || 'Tại quầy / Cửa hàng'}
          </Descriptions.Item>
        </Descriptions>

        {/* Bảng món */}
        <div style={{ marginBottom: 16 }}>
          <Title level={5} style={{ marginBottom: 8, color: '#431407' }}>
            Danh sách món ({(selectedInvoice.chiTiets || []).length} món)
          </Title>
          <Table
            columns={itemColumns}
            dataSource={selectedInvoice.chiTiets || []}
            rowKey={(item, idx) => item.maChiTietDonHang || item.maSanPham || idx}
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 'max-content' }}
          />
        </div>

        {/* Tổng kết thanh toán */}
        <div
          style={{
            background: '#fff7ed',
            padding: 14,
            borderRadius: 10,
            border: '1px solid #fed7aa',
          }}
        >
          {Number(selectedInvoice.tienGiamGia) > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text>Giảm giá voucher:</Text>
              <Text style={{ color: '#16a34a', fontWeight: 'bold' }}>
                -{formatVnd(selectedInvoice.tienGiamGia)}
              </Text>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text>Phí vận chuyển:</Text>
            <Text>{formatVnd(selectedInvoice.phiVanChuyen || 0)}</Text>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderTop: '1px solid #fed7aa',
              paddingTop: 8,
              marginTop: 4,
            }}
          >
            <Text strong style={{ fontSize: 14 }}>
              Tổng tiền hóa đơn:
            </Text>
            <Text strong style={{ fontSize: 17, color: '#ea580c' }}>
              {formatVnd(invoiceTotal)}
            </Text>
          </div>
        </div>
      </div>
    );
  };

  const detailTitleNode = selectedInvoice ? (
    <div>
      <div style={{ fontWeight: 800, fontSize: 16, color: '#431407' }}>
        Hóa đơn #{selectedInvoice.soHoaDon || ''}
      </div>
      <Text type="secondary" style={{ fontSize: 12 }}>
        Tổng thanh toán:{' '}
        {formatVnd(selectedInvoice.tongTien ?? selectedInvoice.tongTienThanhToan ?? 0)}
      </Text>
    </div>
  ) : null;

  return (
    <div style={{ padding: 0, maxWidth: '100%', minWidth: 0, margin: '0 auto' }}>
      {/* Tiêu đề trang */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, color: '#431407', fontWeight: 800 }}>
            Quản lý & Tra cứu Hóa đơn
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Tìm theo số hóa đơn, mã đơn, khách hàng, khoảng ngày xuất, nhân viên và mở đơn hàng gốc
          </Text>
        </div>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
            Làm mới
          </Button>
          {selectedInvoice && (
            <Button onClick={() => closeDetail(true)} icon={<CloseOutlined />}>
              Đóng chi tiết
            </Button>
          )}
        </Space>
      </div>

      {/* Bộ lọc + Thanh kết quả */}
      <Card
        bordered={false}
        style={{
          marginBottom: 16,
          borderRadius: 14,
          boxShadow: '0 2px 10px rgba(124, 45, 18, 0.04)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <Input
            placeholder="Số HĐ, mã đơn, tên khách, SĐT..."
            value={draft.search}
            onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))}
            onPressEnter={() => handleApplyFilter()}
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            allowClear
            style={{ width: screens.sm ? 255 : '100%' }}
          />
          <RangePicker
            value={draft.dateRange}
            onChange={(val) => setDraft((d) => ({ ...d, dateRange: val }))}
            format="DD/MM/YYYY"
            placeholder={['Từ ngày xuất', 'Đến ngày xuất']}
            style={{ width: screens.sm ? 245 : '100%' }}
          />
          <Select
            placeholder="Nhân viên xuất"
            allowClear
            showSearch
            optionFilterProp="label"
            value={draft.maNhanVien}
            onChange={(val) => setDraft((d) => ({ ...d, maNhanVien: val }))}
            options={employeeOptions}
            style={{ width: screens.sm ? 210 : '100%' }}
          />
          <Select
            value={draft.sortBy}
            onChange={(val) => {
              const next = { ...draft, sortBy: val };
              setDraft(next);
              handleApplyFilter(next);
            }}
            options={SORT_OPTIONS}
            style={{ width: screens.sm ? 195 : '100%' }}
          />
        </div>

        {/* Thanh kết quả tổng + nút Lọc / Xóa lọc / Xuất Excel */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            paddingTop: 12,
            borderTop: '1px solid #ffedd5',
          }}
        >
          <Space wrap size={8} align="center">
            <Text style={{ fontSize: 14, color: '#431407' }}>
              Tổng tiền hóa đơn theo bộ lọc:{' '}
              <strong style={{ color: '#ea580c', fontSize: 16 }}>
                {formatVnd(data?.tongTienSauLoc || 0)}
              </strong>{' '}
              · <strong>{data?.totalCount || 0}</strong> hóa đơn
            </Text>
            {selectedEmployeeLabel && (
              <Tag color="blue" style={{ fontWeight: 600, borderRadius: 6 }}>
                Nhân viên: {selectedEmployeeLabel}
              </Tag>
            )}
          </Space>

          <Space wrap>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={() => handleApplyFilter()}
              loading={isFetching}
              style={{ background: '#ea580c', borderColor: '#ea580c' }}
            >
              Lọc
            </Button>
            <Button
              icon={<ClearOutlined />}
              onClick={handleReset}
              disabled={!hasActiveFilters && !draft.search && !draft.dateRange && !draft.maNhanVien}
            >
              Xóa lọc
            </Button>
            <Button
              icon={<FileExcelOutlined />}
              loading={exportingExcel}
              onClick={handleExportExcel}
              style={{
                borderColor: '#86efac',
                color: '#15803d',
                background: '#f0fdf4',
                fontWeight: 600,
              }}
            >
              Xuất Excel
            </Button>
          </Space>
        </div>
      </Card>

      {isError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Không thể tải danh sách hóa đơn"
          description={error?.response?.data?.message || 'Lỗi kết nối máy chủ. Bộ lọc vẫn được giữ nguyên.'}
          action={
            <Button size="small" onClick={() => refetch()}>
              Thử lại
            </Button>
          }
        />
      )}

      {/* Bố cục danh sách + chi tiết 60/40 (màn rộng) hoặc Drawer (màn vừa/nhỏ) */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        <div
          ref={tableContainerRef}
          tabIndex={-1}
          style={{
            flex: isWide && selectedInvoice ? '0 0 60%' : '1 1 100%',
            minWidth: 0,
            outline: 'none',
            transition: 'flex-basis 0.25s ease',
          }}
        >
          <Card
            bordered={false}
            style={{
              borderRadius: 14,
              boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
            }}
          >
            <Table
              columns={columns}
              dataSource={data?.items || []}
              rowKey="maHoaDon"
              loading={isLoading || isFetching}
              scroll={{ x: 780 }}
              onRow={(record) => {
                const isSelected = selectedInvoice?.maHoaDon === record.maHoaDon;
                return {
                  ref: (el) => {
                    if (el) rowRefs.current[record.maHoaDon] = el;
                    else delete rowRefs.current[record.maHoaDon];
                  },
                  tabIndex: 0,
                  'aria-selected': isSelected,
                  onClick: () => showDetail(record),
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      showDetail(record);
                    }
                  },
                  style: {
                    cursor: 'pointer',
                    backgroundColor: isSelected ? '#fff7ed' : undefined,
                    boxShadow: isSelected ? 'inset 4px 0 0 #ea580c' : undefined,
                    transition: 'background-color 0.2s ease',
                  },
                };
              }}
              pagination={{
                current: urlState.page,
                pageSize: urlState.pageSize,
                total: data?.totalCount || 0,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
                showTotal: (total) => `Tổng ${total} hóa đơn`,
                onChange: (page, pageSize) => updateUrlParams({ ...urlState, page, pageSize }),
                size: isWide && selectedInvoice ? 'small' : 'default',
              }}
              bordered
              locale={{
                emptyText: (
                  <Empty
                    description={
                      hasActiveFilters
                        ? 'Không có hóa đơn nào khớp bộ lọc hiện tại'
                        : 'Chưa có hóa đơn nào'
                    }
                  >
                    {hasActiveFilters && (
                      <Button onClick={handleReset} icon={<ClearOutlined />}>
                        Xóa lọc
                      </Button>
                    )}
                  </Empty>
                ),
              }}
            />
          </Card>
        </div>

        {/* Chi tiết bên phải (Màn rộng >= 1200px) */}
        {isWide && selectedInvoice && (
          <div style={{ flex: '0 0 calc(40% - 16px)', minWidth: 0 }}>
            <Card
              bordered
              style={{
                borderRadius: 14,
                boxShadow: '0 4px 18px rgba(234, 88, 12, 0.08)',
                border: '1.5px solid #fed7aa',
                background: '#ffffff',
                maxHeight: 'calc(100vh - 140px)',
                display: 'flex',
                flexDirection: 'column',
              }}
              styles={{
                body: {
                  flex: 1,
                  overflowY: 'auto',
                  padding: 16,
                },
              }}
              title={detailTitleNode}
              extra={
                <Button
                  type="text"
                  icon={<CloseOutlined />}
                  onClick={() => closeDetail(true)}
                  aria-label="Đóng chi tiết hóa đơn"
                />
              }
            >
              {renderDetailBody()}
            </Card>
          </div>
        )}
      </div>

      {/* Ngăn kéo chi tiết (Màn vừa / nhỏ < 1200px) */}
      <Drawer
        open={!isWide && Boolean(selectedInvoice)}
        onClose={() => closeDetail(true)}
        width={screens.md ? 540 : '100%'}
        title={detailTitleNode}
        destroyOnClose={false}
      >
        {renderDetailBody()}
      </Drawer>
    </div>
  );
}
