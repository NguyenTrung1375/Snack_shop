import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Drawer,
  Empty,
  Grid,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  ClearOutlined,
  CloseOutlined,
  EyeOutlined,
  FileExcelOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  useCancelOrder,
  useGenerateInvoice,
  useOrders,
  useUpdateOrderPayment,
  useUpdateOrderStatus,
} from '../../features/orders/hooks';
import { exportOrdersExcel, getOrderDetail } from '../../features/orders/api';
import { downloadBlobFile } from '../../features/reports/api';
import { formatVnDateTime, formatVnd } from '../../shared/utils/formatters';
import OrderDetailPanelContent, {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
} from './OrderDetailPanelContent';

const { Option } = Select;
const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const DEFAULT_FILTERS = {
  keyword: '',
  trangThai: undefined,
  trangThaiThanhToan: undefined,
  dateRange: null,
  sortBy: 'ngay_tao_desc',
};

const SORT_OPTIONS = [
  { value: 'ngay_tao_desc', label: 'Mới nhất' },
  { value: 'ngay_tao_asc', label: 'Cũ nhất' },
  { value: 'tong_tien_desc', label: 'Tổng tiền cao nhất' },
  { value: 'tong_tien_asc', label: 'Tổng tiền thấp nhất' },
];

export default function OrderManagerPage() {
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const isWide = Boolean(screens.xl);

  // Draft filter inputs & committed query params
  const [draft, setDraft] = useState(DEFAULT_FILTERS);
  const [applied, setApplied] = useState(DEFAULT_FILTERS);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20 });

  const apiParams = useMemo(() => {
    const p = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      sortBy: applied.sortBy || 'ngay_tao_desc',
    };
    if (applied.keyword?.trim()) p.keyword = applied.keyword.trim();
    if (applied.trangThai) p.trangThai = applied.trangThai;
    if (applied.trangThaiThanhToan) p.trangThaiThanhToan = applied.trangThaiThanhToan;
    if (applied.dateRange?.[0]) p.tuNgay = applied.dateRange[0].format('YYYY-MM-DD');
    if (applied.dateRange?.[1]) p.denNgay = applied.dateRange[1].format('YYYY-MM-DD');
    return p;
  }, [applied, pagination]);

  const { data, isLoading, isFetching, isError, error, refetch } = useOrders(apiParams);

  const { mutate: updateStatus, isPending: isUpdatingStatus } = useUpdateOrderStatus();
  const { mutate: updatePayment, isPending: isUpdatingPayment } = useUpdateOrderPayment();
  const { mutate: generateInvoice, isPending: isGeneratingInvoice } = useGenerateInvoice();
  const { mutate: cancelOrder, isPending: isCancelling } = useCancelOrder();

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const detailRequest = useRef(0);
  const tableContainerRef = useRef(null);
  const rowRefs = useRef({});
  const lastFocusedOrderIdRef = useRef(null);

  const closeDetail = useCallback((restoreFocus = false) => {
    detailRequest.current++;
    const lastId = lastFocusedOrderIdRef.current;
    setSelectedOrder(null);
    setLoadingDetail(false);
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
  }, []);

  useEffect(() => {
    if (!selectedOrder) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeDetail(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrder, closeDetail]);

  const handleApplyFilter = (overrideDraft) => {
    const next = overrideDraft || draft;
    setApplied(next);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleResetFilter = () => {
    setDraft(DEFAULT_FILTERS);
    setApplied(DEFAULT_FILTERS);
    setPagination({ page: 1, pageSize: 20 });
  };

  const handleExportExcel = async () => {
    try {
      setExportingExcel(true);
      const exportParams = { ...apiParams };
      delete exportParams.page;
      delete exportParams.pageSize;
      const res = await exportOrdersExcel(exportParams);
      const fileName = `DonHang_SnackShop_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`;
      downloadBlobFile(res.data, fileName);
      message.success('Đã xuất danh sách đơn hàng ra Excel!');
    } catch (err) {
      message.error(err?.response?.data?.message || 'Không thể xuất file Excel. Vui lòng thử lại!');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleViewDetail = async (record) => {
    lastFocusedOrderIdRef.current = record.maDonHang;
    if (selectedOrder?.maDonHang === record.maDonHang) {
      return;
    }
    const request = ++detailRequest.current;
    setSelectedOrder(record);
    try {
      setLoadingDetail(true);
      const detail = await getOrderDetail(record.maDonHang);
      if (detail && request === detailRequest.current) {
        setSelectedOrder(detail);
      }
    } catch {
      // Keep record as fallback if detail request fails
    } finally {
      if (request === detailRequest.current) {
        setLoadingDetail(false);
      }
    }
  };

  const syncAfterOrderMutation = async (orderId, nextOrderStatus, nextPaymentStatus) => {
    await refetch();

    const filteredOutByOrderStatus =
      Boolean(applied.trangThai) && nextOrderStatus && nextOrderStatus !== applied.trangThai;
    const filteredOutByPayment =
      Boolean(applied.trangThaiThanhToan) &&
      nextPaymentStatus &&
      nextPaymentStatus !== applied.trangThaiThanhToan;

    if (filteredOutByOrderStatus || filteredOutByPayment) {
      const code = selectedOrder?.maCode ? `#${selectedOrder.maCode}` : 'Đơn hàng';
      const newLabel = filteredOutByOrderStatus
        ? ORDER_STATUS_LABELS[nextOrderStatus] || nextOrderStatus
        : PAYMENT_STATUS_LABELS[nextPaymentStatus] || nextPaymentStatus;
      const filterLabel = filteredOutByOrderStatus
        ? ORDER_STATUS_LABELS[applied.trangThai] || applied.trangThai
        : PAYMENT_STATUS_LABELS[applied.trangThaiThanhToan] || applied.trangThaiThanhToan;

      closeDetail(false);
      requestAnimationFrame(() => {
        tableContainerRef.current?.focus();
      });
      message.info(
        `${code} đã chuyển sang "${newLabel}" nên không còn khớp bộ lọc "${filterLabel}" hiện tại.`
      );
      return;
    }

    try {
      const fresh = await getOrderDetail(orderId);
      if (fresh) {
        setSelectedOrder((prev) => (prev?.maDonHang === orderId ? fresh : prev));
      }
    } catch {
      // Keep optimistic state if detail reload fails
    }
  };

  const handleStatusChange = (id, currentStatus, newStatus) => {
    if (currentStatus === newStatus) return;
    updateStatus(
      { id, status: newStatus },
      {
        onSuccess: (updated) => {
          message.success(
            newStatus === 'da_giao'
              ? 'Đã giao hàng thành công và tự động lập hóa đơn!'
              : 'Cập nhật trạng thái đơn hàng thành công!'
          );
          const nextPay = updated?.trangThaiThanhToan || selectedOrder?.trangThaiThanhToan;
          syncAfterOrderMutation(id, newStatus, nextPay);
        },
        onError: (err) =>
          message.error(err?.response?.data?.message || 'Lỗi khi cập nhật trạng thái đơn hàng'),
      }
    );
  };

  const handlePaymentChange = (id, isPaid) => {
    const status = isPaid ? 'da_thanh_toan' : 'chua_thanh_toan';
    updatePayment(
      { id, payload: { trangThaiThanhToan: status } },
      {
        onSuccess: (updated) => {
          message.success('Cập nhật trạng thái thanh toán thành công!');
          const nextOrderStatus = updated?.trangThaiDonHang || selectedOrder?.trangThaiDonHang;
          syncAfterOrderMutation(id, nextOrderStatus, status);
        },
        onError: (err) =>
          message.error(err?.response?.data?.message || 'Lỗi khi cập nhật thanh toán'),
      }
    );
  };

  const handleCreateInvoice = (id) => {
    generateInvoice(id, {
      onSuccess: () => {
        message.success('Đã xuất hóa đơn bán lẻ thành công!');
        syncAfterOrderMutation(id, selectedOrder?.trangThaiDonHang, selectedOrder?.trangThaiThanhToan);
      },
      onError: (err) =>
        message.error(err?.response?.data?.message || 'Không thể xuất hóa đơn cho đơn hàng này'),
    });
  };

  const handleCancelOrder = (id) => {
    cancelOrder(
      { id, lyDoHuy: 'Hủy theo yêu cầu của quản lý Back-Office' },
      {
        onSuccess: (updated) => {
          message.success('Đã hủy đơn hàng và hoàn trả tồn kho!');
          syncAfterOrderMutation(
            id,
            'da_huy',
            updated?.trangThaiThanhToan || selectedOrder?.trangThaiThanhToan
          );
        },
        onError: (err) =>
          message.error(err?.response?.data?.message || 'Không thể hủy đơn hàng'),
      }
    );
  };

  const hasActiveFilters = Boolean(
    applied.keyword?.trim() ||
      applied.trangThai ||
      applied.trangThaiThanhToan ||
      applied.dateRange?.[0] ||
      applied.dateRange?.[1] ||
      (applied.sortBy && applied.sortBy !== 'ngay_tao_desc')
  );

  const activeStatusBadgeText = applied.trangThai
    ? `Trạng thái: ${ORDER_STATUS_LABELS[applied.trangThai] || applied.trangThai}`
    : 'Tất cả trạng thái (gồm cả đơn hủy)';

  const columns = [
    {
      title: 'Mã đơn',
      dataIndex: 'maCode',
      key: 'maCode',
      width: 120,
      render: (val, record) => {
        const isSelected = selectedOrder?.maDonHang === record.maDonHang;
        return (
          <Space orientation="vertical" size={2}>
            <Text strong style={{ color: '#ea580c', whiteSpace: 'nowrap' }}>
              #{val}
            </Text>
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
      title: 'Ngày tạo',
      dataIndex: 'ngayTao',
      key: 'ngayTao',
      width: 132,
      render: (val) => (
        <span style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
          {formatVnDateTime(val)}
        </span>
      ),
    },
    {
      title: 'Người nhận',
      dataIndex: 'tenNguoiNhan',
      key: 'tenNguoiNhan',
      render: (val, record) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1e293b' }}>{val || 'Khách hàng'}</div>
          {record.sdtNguoiNhan && (
            <div style={{ fontSize: 12, color: '#64748b' }}>{record.sdtNguoiNhan}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Tổng phải trả',
      dataIndex: 'tongTienThanhToan',
      key: 'tongTienThanhToan',
      align: 'right',
      width: 135,
      render: (val) => (
        <Text strong style={{ color: '#c2410c', whiteSpace: 'nowrap' }}>
          {formatVnd(val)}
        </Text>
      ),
    },
    {
      title: 'Trạng thái đơn',
      dataIndex: 'trangThaiDonHang',
      key: 'trangThaiDonHang',
      width: 128,
      render: (status) => (
        <Tag
          color={ORDER_STATUS_COLORS[status]}
          style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px', margin: 0 }}
        >
          {ORDER_STATUS_LABELS[status] || status}
        </Tag>
      ),
    },
    {
      title: 'Thanh toán',
      dataIndex: 'trangThaiThanhToan',
      key: 'trangThaiThanhToan',
      width: 136,
      render: (status) => (
        <Tag
          color={PAYMENT_STATUS_COLORS[status] || 'orange'}
          style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px', margin: 0 }}
        >
          {PAYMENT_STATUS_LABELS[status] || status}
        </Tag>
      ),
    },
  ];

  const detailTitleNode = selectedOrder ? (
    <div>
      <div style={{ fontWeight: 800, fontSize: 16, color: '#431407' }}>
        Chi tiết đơn #{selectedOrder.maCode || selectedOrder.maDonHang?.slice(0, 8)}
      </div>
      <Text type="secondary" style={{ fontSize: 12 }}>
        Tổng phải trả: {formatVnd(selectedOrder.tongTienThanhToan || 0)}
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
            Quản lý Đơn hàng
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Tra cứu theo từ khóa, khoảng ngày tạo, trạng thái đơn, thanh toán và xử lý đơn hàng
          </Text>
        </div>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
            Làm mới
          </Button>
          {selectedOrder && (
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
            placeholder="Mã đơn, tên người nhận, SĐT..."
            value={draft.keyword}
            onChange={(e) => setDraft((d) => ({ ...d, keyword: e.target.value }))}
            onPressEnter={() => handleApplyFilter()}
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            allowClear
            style={{ width: screens.sm ? 250 : '100%' }}
          />
          <RangePicker
            value={draft.dateRange}
            onChange={(val) => setDraft((d) => ({ ...d, dateRange: val }))}
            format="DD/MM/YYYY"
            placeholder={['Từ ngày tạo', 'Đến ngày tạo']}
            style={{ width: screens.sm ? 245 : '100%' }}
          />
          <Select
            placeholder="Trạng thái đơn"
            allowClear
            value={draft.trangThai}
            onChange={(val) => setDraft((d) => ({ ...d, trangThai: val }))}
            style={{ width: screens.sm ? 165 : '100%' }}
          >
            {Object.keys(ORDER_STATUS_LABELS).map((key) => (
              <Option key={key} value={key}>
                {ORDER_STATUS_LABELS[key]}
              </Option>
            ))}
          </Select>
          <Select
            placeholder="Thanh toán"
            allowClear
            value={draft.trangThaiThanhToan}
            onChange={(val) => setDraft((d) => ({ ...d, trangThaiThanhToan: val }))}
            style={{ width: screens.sm ? 170 : '100%' }}
          >
            {Object.keys(PAYMENT_STATUS_LABELS).map((key) => (
              <Option key={key} value={key}>
                {PAYMENT_STATUS_LABELS[key]}
              </Option>
            ))}
          </Select>
          <Select
            value={draft.sortBy}
            onChange={(val) => {
              const next = { ...draft, sortBy: val };
              setDraft(next);
              handleApplyFilter(next);
            }}
            style={{ width: screens.sm ? 185 : '100%' }}
            options={SORT_OPTIONS}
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
              Tổng giá trị đơn theo bộ lọc:{' '}
              <strong style={{ color: '#ea580c', fontSize: 16 }}>
                {formatVnd(data?.tongTienSauLoc || 0)}
              </strong>{' '}
              · <strong>{data?.totalCount || 0}</strong> đơn
            </Text>
            <Tag
              color={applied.trangThai ? ORDER_STATUS_COLORS[applied.trangThai] : 'default'}
              style={{ fontWeight: 600, borderRadius: 6 }}
            >
              {activeStatusBadgeText}
            </Tag>
            {applied.trangThaiThanhToan && (
              <Tag
                color={PAYMENT_STATUS_COLORS[applied.trangThaiThanhToan] || 'orange'}
                style={{ fontWeight: 600, borderRadius: 6 }}
              >
                TT: {PAYMENT_STATUS_LABELS[applied.trangThaiThanhToan]}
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
              onClick={handleResetFilter}
              disabled={!hasActiveFilters && !draft.keyword && !draft.dateRange && !draft.trangThai && !draft.trangThaiThanhToan}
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
          message="Không thể tải danh sách đơn hàng"
          description={error?.response?.data?.message || 'Lỗi kết nối máy chủ. Bộ lọc vẫn được giữ nguyên.'}
          action={
            <Button size="small" onClick={() => refetch()}>
              Thử lại
            </Button>
          }
        />
      )}

      {/* Bố cục danh sách + chi tiết 60/40 (màn rộng) hoặc Drawer (màn vừa/nhỏ) */}
      <div
        style={{
          display: 'flex',
          gap: 16,
          alignItems: 'flex-start',
        }}
      >
        {/* BẢNG DANH SÁCH */}
        <div
          ref={tableContainerRef}
          tabIndex={-1}
          style={{
            flex: isWide && selectedOrder ? '0 0 60%' : '1 1 100%',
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
              rowKey="maDonHang"
              loading={isLoading || isFetching}
              scroll={{ x: 760 }}
              onRow={(record) => {
                const isSelected = selectedOrder?.maDonHang === record.maDonHang;
                return {
                  ref: (el) => {
                    if (el) rowRefs.current[record.maDonHang] = el;
                    else delete rowRefs.current[record.maDonHang];
                  },
                  tabIndex: 0,
                  'aria-selected': isSelected,
                  onClick: () => handleViewDetail(record),
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleViewDetail(record);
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
                current: pagination.page,
                pageSize: pagination.pageSize,
                total: data?.totalCount || 0,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
                showTotal: (total) => `Tổng ${total} đơn`,
                onChange: (page, pageSize) => setPagination({ page, pageSize }),
                size: isWide && selectedOrder ? 'small' : 'default',
              }}
              bordered
              locale={{
                emptyText: (
                  <Empty
                    description={
                      hasActiveFilters
                        ? 'Không có đơn hàng nào khớp bộ lọc hiện tại'
                        : 'Chưa có đơn hàng nào'
                    }
                  >
                    {hasActiveFilters && (
                      <Button onClick={handleResetFilter} icon={<ClearOutlined />}>
                        Xóa lọc
                      </Button>
                    )}
                  </Empty>
                ),
              }}
            />
          </Card>
        </div>

        {/* CHI TIẾT BÊN PHẢI (Màn hình rộng >= 1200px) */}
        {isWide && selectedOrder && (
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
                  aria-label="Đóng chi tiết đơn hàng"
                />
              }
            >
              <OrderDetailPanelContent
                order={selectedOrder}
                loading={loadingDetail}
                isUpdatingStatus={isUpdatingStatus}
                isUpdatingPayment={isUpdatingPayment}
                isGeneratingInvoice={isGeneratingInvoice}
                isCancelling={isCancelling}
                onStatusChange={handleStatusChange}
                onPaymentChange={handlePaymentChange}
                onGenerateInvoice={handleCreateInvoice}
                onCancelOrder={handleCancelOrder}
              />
            </Card>
          </div>
        )}
      </div>

      {/* NGĂN KÉO CHI TIẾT (Màn hình < 1200px: 1024px & 390px) */}
      <Drawer
        open={!isWide && Boolean(selectedOrder)}
        onClose={() => closeDetail(true)}
        width={screens.md ? 560 : '100%'}
        title={detailTitleNode}
        destroyOnClose={false}
      >
        <OrderDetailPanelContent
          order={selectedOrder}
          loading={loadingDetail}
          isUpdatingStatus={isUpdatingStatus}
          isUpdatingPayment={isUpdatingPayment}
          isGeneratingInvoice={isGeneratingInvoice}
          isCancelling={isCancelling}
          onStatusChange={handleStatusChange}
          onPaymentChange={handlePaymentChange}
          onGenerateInvoice={handleCreateInvoice}
          onCancelOrder={handleCancelOrder}
        />
      </Drawer>
    </div>
  );
}
