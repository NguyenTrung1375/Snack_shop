import React, { useState, useRef } from 'react';
import { 
  Table, 
  Button, 
  Space, 
  Select, 
  Tag, 
  message, 
  Typography, 
  Descriptions, 
  Image, 
  Spin, 
  Timeline, 
  Popconfirm,
  Row,
  Col,
  Card,
  Empty
} from 'antd';
import { 
  EyeOutlined, 
  CheckCircleOutlined, 
  CarOutlined, 
  CheckOutlined, 
  CloseCircleOutlined,
  FileTextOutlined,
  CloseOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { 
  useOrders, 
  useUpdateOrderStatus, 
  useUpdateOrderPayment,
  useGenerateInvoice,
  useCancelOrder
} from '../../features/orders/hooks';
import { getOrderDetail } from '../../features/orders/api';
import { formatVnd } from '../../shared/utils/formatters';

const { Option } = Select;
const { Title, Text } = Typography;

const statusColors = {
  cho_xac_nhan: 'orange',
  da_xac_nhan: 'blue',
  dang_giao: 'cyan',
  da_giao: 'green',
  da_huy: 'red'
};

const statusLabels = {
  cho_xac_nhan: 'Chờ xác nhận',
  da_xac_nhan: 'Đã xác nhận',
  dang_giao: 'Đang giao',
  da_giao: 'Đã giao',
  da_huy: 'Đã hủy'
};

const paymentLabels = {
  chua_thanh_toan: 'Chưa thanh toán',
  da_thanh_toan: 'Đã thanh toán',
  da_hoan_tien: 'Đã hoàn tiền'
};

const allowedNextStates = {
  cho_xac_nhan: ['cho_xac_nhan', 'da_xac_nhan', 'da_huy'],
  da_xac_nhan: ['da_xac_nhan', 'dang_giao', 'da_huy'],
  dang_giao: ['dang_giao', 'da_giao'],
  da_giao: ['da_giao'],
  da_huy: ['da_huy']
};

export default function OrderManagerPage() {
  const [params, setParams] = useState({ page: 1, pageSize: 20 });
  const { data, isLoading } = useOrders(params);

  const { mutate: updateStatus, isPending: isUpdatingStatus } = useUpdateOrderStatus();
  const { mutate: updatePayment, isPending: isUpdatingPayment } = useUpdateOrderPayment();
  const { mutate: generateInvoice, isPending: isGeneratingInvoice } = useGenerateInvoice();
  const { mutate: cancelOrder, isPending: isCancelling } = useCancelOrder();

  // State for Sub-form Order Detail
  const [selectedOrder, setSelectedOrder] = useState(null);
  const detailRequest = useRef(0);
  const closeDetail = () => {
    detailRequest.current++;
    setSelectedOrder(null);
    setLoadingDetail(false);
  };
  const [loadingDetail, setLoadingDetail] = useState(false);

  const handleStatusChange = (id, currentStatus, newStatus) => {
    if (currentStatus === newStatus) return;
    updateStatus({ id, status: newStatus }, {
      onSuccess: () => {
        message.success(newStatus === 'da_giao' ? 'Đã giao hàng và tự động xuất hóa đơn!' : 'Cập nhật trạng thái thành công');
        if (selectedOrder && selectedOrder.maDonHang === id) {
          setSelectedOrder((prev) => prev?.maDonHang === id ? ({ ...prev, trangThaiDonHang: newStatus }) : prev);
          getOrderDetail(id).then((fresh) => {
            if (fresh) setSelectedOrder(prev => prev?.maDonHang === id ? fresh : prev);
          }).catch(() => {});
        }
      },
      onError: (err) => message.error(err?.response?.data?.message || 'Lỗi khi cập nhật trạng thái')
    });
  };

  const handlePaymentChange = (id, isPaid) => {
    const status = isPaid ? 'da_thanh_toan' : 'chua_thanh_toan';
    updatePayment({ id, payload: { trangThaiThanhToan: status } }, {
      onSuccess: () => {
        message.success('Cập nhật thanh toán thành công');
        if (selectedOrder && selectedOrder.maDonHang === id) {
          setSelectedOrder((prev) => prev?.maDonHang === id ? ({ ...prev, trangThaiThanhToan: status }) : prev);
        }
      },
      onError: () => message.error('Lỗi khi cập nhật thanh toán')
    });
  };

  const handleCreateInvoice = (id) => {
    generateInvoice(id, {
      onSuccess: () => {
        message.success('Đã xuất hóa đơn bán lẻ thành công!');
        getOrderDetail(id).then((fresh) => {
          if (fresh) setSelectedOrder(prev => prev?.maDonHang === id ? fresh : prev);
        }).catch(() => {});
      },
      onError: (err) => message.error(err?.response?.data?.message || 'Không thể xuất hóa đơn cho đơn hàng này')
    });
  };

  const handleCancelOrder = (id) => {
    cancelOrder({ id, lyDoHuy: 'Hủy theo yêu cầu của quản lý Back-Office' }, {
      onSuccess: () => {
        message.success('Đã hủy đơn hàng và hoàn trả tồn kho!');
        setSelectedOrder((prev) => prev?.maDonHang === id ? ({ ...prev, trangThaiDonHang: 'da_huy' }) : prev);
        getOrderDetail(id).then((fresh) => {
          if (fresh) setSelectedOrder(prev => prev?.maDonHang === id ? fresh : prev);
        }).catch(() => {});
      },
      onError: (err) => message.error(err?.response?.data?.message || 'Không thể hủy đơn hàng')
    });
  };

  const handleViewDetail = async (record) => {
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
      // Use record as fallback
    } finally {
      if (request === detailRequest.current) setLoadingDetail(false);
    }
  };

  // Columns definition: ALL CELLS are clickable and point to the sub-form
  const columns = [
    { 
      title: 'Mã ĐH', 
      dataIndex: 'maCode', 
      key: 'maCode', 
      width: 120,
      render: (val, record) => {
        const isSelected = selectedOrder?.maDonHang === record.maDonHang;
        return (
          <Space orientation="vertical" size={2}>
            <Text strong style={{ color: '#ea580c' }}>
              #{val}
            </Text>
            {isSelected && (
              <Tag color="orange" style={{ fontSize: 11, fontWeight: 700, borderRadius: 4 }}>
                <EyeOutlined /> Đang xem
              </Tag>
            )}
          </Space>
        );
      }
    },
    { 
      title: 'Khách hàng', 
      dataIndex: 'tenNguoiNhan', 
      key: 'tenNguoiNhan',
      render: (val, record) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1e293b' }}>{val || 'Khách hàng'}</div>
          {record.sdtNguoiNhan && (
            <div style={{ fontSize: 11, color: '#64748b' }}>{record.sdtNguoiNhan}</div>
          )}
        </div>
      )
    },
    { 
      title: 'Ngày tạo', 
      dataIndex: 'ngayTao', 
      key: 'ngayTao',
      width: 130,
      render: val => dayjs(val).format('DD/MM/YYYY HH:mm')
    },
    { 
      title: 'Tổng tiền', 
      dataIndex: 'tongTienThanhToan', 
      key: 'tongTienThanhToan',
      align: 'right',
      width: 135,
      render: val => (
        <Text strong style={{ color: '#c2410c' }}>
          {formatVnd(val)}
        </Text>
      )
    },
    {
      title: 'Thanh toán',
      dataIndex: 'trangThaiThanhToan',
      key: 'trangThaiThanhToan',
      width: 130,
      render: (status) => (
        <Tag 
          color={status === 'da_thanh_toan' ? 'green' : 'orange'} 
          style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px' }}
        >
          {paymentLabels[status] || status}
        </Tag>
      )
    },
    {
      title: 'Trạng thái',
      dataIndex: 'trangThaiDonHang',
      key: 'trangThaiDonHang',
      width: 130,
      render: (status) => (
        <Tag 
          color={statusColors[status]} 
          style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px' }}
        >
          {statusLabels[status] || status}
        </Tag>
      )
    },
  ];

  const orderItemColumns = [
    {
      title: 'Món ăn',
      dataIndex: 'tenSanPham',
      key: 'tenSanPham',
      render: (val, item) => (
        <Space>
          {item.hinhAnhDaiDien && (
            <Image src={item.hinhAnhDaiDien} width={42} height={42} style={{ borderRadius: 6, objectFit: 'cover' }} />
          )}
          <span style={{ fontWeight: 600, color: '#1e293b' }}>{val}</span>
        </Space>
      )
    },
    {
      title: 'Đơn giá',
      dataIndex: 'giaBan',
      key: 'giaBan',
      align: 'right',
      render: (val, item) => formatVnd(val || item.donGia || 0),
    },
    { title: 'SL', dataIndex: 'soLuong', key: 'soLuong', width: 60, align: 'center' },
    {
      title: 'Thành tiền',
      dataIndex: 'thanhTien',
      key: 'thanhTien',
      align: 'right',
      render: (val, item) => (
        <Text strong style={{ color: '#ea580c' }}>
          {formatVnd(val || ((item.giaBan || item.donGia || 0) * item.soLuong))}
        </Text>
      ),
    },
  ];

  return (
    <div style={{ padding: 24, maxWidth: '100%', margin: '0 auto' }}>
      <Space style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap' }}>
        <div>
          <Title level={4} style={{ margin: 0, color: '#431407' }}>📦 Quản lý Đơn hàng</Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            💡 Nhấn vào bất kỳ đơn nào để mở Sub-form chi tiết 2 bảng bên cạnh (không bị che khuất danh sách đơn)
          </Text>
        </div>
        <Space>
          <Select 
            placeholder="Lọc trạng thái" 
            allowClear 
            style={{ width: 180 }}
            onChange={val => setParams(p => ({ ...p, trangThai: val, page: 1 }))}
          >
            {Object.keys(statusLabels).map(key => (
              <Option key={key} value={key}>{statusLabels[key]}</Option>
            ))}
          </Select>
          {selectedOrder && (
            <Button onClick={closeDetail} icon={<CloseOutlined />}>
              Đóng xem chi tiết
            </Button>
          )}
        </Space>
      </Space>

      {/* Thiết kế 2 Bảng: Bảng 1 (Danh sách Đơn hàng) & Bảng 2 (Sub-form Chi tiết món ăn & xử lý) */}
      <Row gutter={[16, 16]}>
        {/* BẢNG 1: DANH SÁCH TẤT CẢ ĐƠN HÀNG */}
        <Col xs={24} lg={selectedOrder ? 11 : 24} style={{ transition: 'all 0.3s ease' }}>
          <Card
            title={
              <Space>
                <span>📋 Danh sách Đơn hàng</span>
                <Tag color="orange">{data?.totalCount || 0} đơn</Tag>
              </Space>
            }
            bordered={false}
            style={{ 
              borderRadius: 12, 
              boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
              maxHeight: selectedOrder ? 'calc(100vh - 200px)' : undefined,
              overflowY: selectedOrder ? 'auto' : undefined
            }}
          >
            <Table
              columns={columns}
              dataSource={data?.items || []}
              rowKey="maDonHang"
              loading={isLoading}
              onRow={(record) => {
                const isSelected = selectedOrder?.maDonHang === record.maDonHang;
                return {
                  onClick: () => handleViewDetail(record),
                  style: {
                    cursor: 'pointer',
                    backgroundColor: isSelected ? '#fff7ed' : undefined,
                    borderLeft: isSelected ? '4px solid #ea580c' : '4px solid transparent',
                    transition: 'all 0.2s ease'
                  },
                };
              }}
              pagination={{
                current: params.page,
                pageSize: params.pageSize,
                total: data?.totalCount || 0,
                showTotal: (total) => `Tổng ${total} đơn`,
                onChange: (page, pageSize) => setParams((p) => ({ ...p, page, pageSize })),
                size: selectedOrder ? 'small' : 'default'
              }}
              bordered
              locale={{ emptyText: <Empty description="Không tìm thấy đơn hàng nào" /> }}
            />
          </Card>
        </Col>

        {/* BẢNG 2: SUB-FORM CHI TIẾT ĐƠN HÀNG ĐƯỢC CHỌN (Có thanh cuộn dọc độc lập) */}
        {selectedOrder && (
          <Col xs={24} lg={13} style={{ transition: 'all 0.3s ease' }}>
            <Card
              bordered
              style={{
                borderRadius: 12,
                boxShadow: '0 4px 18px rgba(234, 88, 12, 0.08)',
                border: '1.5px solid #fed7aa',
                background: '#ffffff',
                height: 'calc(100vh - 200px)',
                display: 'flex',
                flexDirection: 'column'
              }}
              styles={{
                body: {
                  flex: 1,
                  overflowY: 'auto',
                  padding: 16
                }
              }}
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 20 }}>📦</span>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 16, color: '#431407' }}>
                      Chi tiết Đơn hàng #{selectedOrder.maCode || selectedOrder.maDonHang?.slice(0, 8) || ''}
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Đặt lúc: {selectedOrder.ngayTao ? dayjs(selectedOrder.ngayTao).format('DD/MM/YYYY HH:mm:ss') : '—'}
                    </Text>
                  </div>
                </div>
              }
              extra={
                <Space>
                  {selectedOrder.trangThaiDonHang && (
                    <Tag 
                      color={statusColors[selectedOrder.trangThaiDonHang]} 
                      style={{ fontSize: 12, padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}
                    >
                      {statusLabels[selectedOrder.trangThaiDonHang] || selectedOrder.trangThaiDonHang}
                    </Tag>
                  )}
                  <Button 
                    type="text" 
                    icon={<CloseOutlined />} 
                    onClick={closeDetail}
                    title="Đóng sub-form"
                  />
                </Space>
              }
            >
              {loadingDetail ? (
                <div style={{ textAlign: 'center', padding: 60 }}>
                  <Spin size="large" />
                  <div style={{ marginTop: 14, color: '#64748b' }}>Đang tải dữ liệu chi tiết đơn hàng từ máy chủ...</div>
                </div>
              ) : (
                <div>
                  {/* Thanh điều khiển trạng thái nhanh */}
                  <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                      <Space direction="vertical" size={2}>
                        <Text type="secondary" style={{ fontSize: 11 }}>Cập nhật trạng thái:</Text>
                        <Select 
                          value={selectedOrder.trangThaiDonHang} 
                          onChange={(val) => handleStatusChange(selectedOrder.maDonHang, selectedOrder.trangThaiDonHang, val)}
                          disabled={selectedOrder.trangThaiDonHang === 'da_giao' || selectedOrder.trangThaiDonHang === 'da_huy'}
                          loading={isUpdatingStatus}
                          size="small"
                          style={{ width: 160 }}
                        >
                          {Object.keys(statusLabels).map(key => {
                            const allowed = allowedNextStates[selectedOrder.trangThaiDonHang] || [selectedOrder.trangThaiDonHang];
                            return (
                              <Option key={key} value={key} disabled={!allowed.includes(key)}>
                                {statusLabels[key]}
                              </Option>
                            );
                          })}
                        </Select>
                      </Space>

                      <Space direction="vertical" size={2}>
                        <Text type="secondary" style={{ fontSize: 11 }}>Trạng thái thanh toán:</Text>
                        <Select 
                          value={selectedOrder.trangThaiThanhToan === 'da_thanh_toan'} 
                          onChange={(val) => handlePaymentChange(selectedOrder.maDonHang, val)}
                          disabled={selectedOrder.trangThaiDonHang === 'da_huy' || selectedOrder.trangThaiThanhToan !== 'chua_thanh_toan'}
                          loading={isUpdatingPayment}
                          size="small"
                          style={{ width: 160 }}
                        >
                          <Option value={false}>⏳ Chưa thanh toán</Option>
                          <Option value={true}>✅ Đã thanh toán</Option>
                        </Select>
                      </Space>
                    </div>

                    {/* Nút hành động nhanh */}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
                      {selectedOrder.trangThaiDonHang === 'cho_xac_nhan' && (
                        <Button
                          type="primary"
                          size="small"
                          icon={<CheckCircleOutlined />}
                          style={{ background: '#16a34a', borderColor: '#16a34a' }}
                          onClick={() => handleStatusChange(selectedOrder.maDonHang, 'cho_xac_nhan', 'da_xac_nhan')}
                          loading={isUpdatingStatus}
                        >
                          Duyệt đơn
                        </Button>
                      )}
                      {selectedOrder.trangThaiDonHang === 'da_xac_nhan' && (
                        <Button
                          type="primary"
                          size="small"
                          icon={<CarOutlined />}
                          style={{ background: '#2563eb', borderColor: '#2563eb' }}
                          onClick={() => handleStatusChange(selectedOrder.maDonHang, 'da_xac_nhan', 'dang_giao')}
                          loading={isUpdatingStatus}
                        >
                          Giao hàng
                        </Button>
                      )}
                      {selectedOrder.trangThaiDonHang === 'dang_giao' && (
                        <Button
                          type="primary"
                          size="small"
                          icon={<CheckOutlined />}
                          style={{ background: '#059669', borderColor: '#059669' }}
                          onClick={() => handleStatusChange(selectedOrder.maDonHang, 'dang_giao', 'da_giao')}
                          loading={isUpdatingStatus}
                        >
                          Hoàn tất giao
                        </Button>
                      )}
                      {selectedOrder.trangThaiDonHang === 'da_giao' && !selectedOrder.hoaDon && (
                        <Button
                          type="primary"
                          size="small"
                          icon={<FileTextOutlined />}
                          style={{ background: '#0284c7', borderColor: '#0284c7' }}
                          onClick={() => handleCreateInvoice(selectedOrder.maDonHang)}
                          loading={isGeneratingInvoice}
                        >
                          Xuất hóa đơn
                        </Button>
                      )}
                      {['cho_xac_nhan', 'da_xac_nhan'].includes(selectedOrder.trangThaiDonHang) && (
                        <Popconfirm
                          title="Hủy đơn hàng này?"
                          description="Tồn kho sẽ được tự động hoàn lại."
                          onConfirm={() => handleCancelOrder(selectedOrder.maDonHang)}
                          okText="Hủy đơn"
                          cancelText="Quay lại"
                          okButtonProps={{ danger: true }}
                        >
                          <Button danger size="small" icon={<CloseCircleOutlined />} loading={isCancelling}>
                            Hủy đơn
                          </Button>
                        </Popconfirm>
                      )}
                    </div>
                  </div>

                  {/* Thông tin người nhận */}
                  <Descriptions 
                    title={<span style={{ color: '#431407', fontWeight: 700, fontSize: 13 }}>👤 Thông tin giao nhận</span>} 
                    bordered 
                    size="small" 
                    column={{ xs: 1, sm: 2 }}
                    style={{ marginBottom: 16 }}
                  >
                    <Descriptions.Item label="Người nhận">
                      <Text strong>{selectedOrder.tenNguoiNhan}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Số điện thoại">
                      <a href={`tel:${selectedOrder.sdtNguoiNhan}`} style={{ color: '#2563eb', fontWeight: 600 }}>
                        📞 {selectedOrder.sdtNguoiNhan}
                      </a>
                    </Descriptions.Item>
                    <Descriptions.Item label="Địa chỉ giao" span={2}>
                      <Text>{selectedOrder.diaChiGiaoHang || 'Tại quầy / Cửa hàng'}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Phương thức TT">
                      <Tag color="purple">{selectedOrder.phuongThucThanhToan?.toUpperCase() || 'COD'}</Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Trạng thái TT">
                      <Tag color={selectedOrder.trangThaiThanhToan === 'da_thanh_toan' ? 'green' : 'orange'}>
                        {paymentLabels[selectedOrder.trangThaiThanhToan] || selectedOrder.trangThaiThanhToan}
                      </Tag>
                    </Descriptions.Item>
                    {selectedOrder.ghiChu && (
                      <Descriptions.Item label="Ghi chú shipper" span={2}>
                        <Text style={{ fontStyle: 'italic', color: '#b45309' }}>{selectedOrder.ghiChu}</Text>
                      </Descriptions.Item>
                    )}
                    {selectedOrder.hoaDon && (
                      <Descriptions.Item label="Hóa đơn phát hành" span={2}>
                        <Tag color="cyan">🧾 Số HĐ: {selectedOrder.hoaDon.soHoaDon}</Tag>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          (Xuất lúc {dayjs(selectedOrder.hoaDon.ngayXuatHoaDon).format('DD/MM/YYYY HH:mm')})
                        </Text>
                      </Descriptions.Item>
                    )}
                  </Descriptions>

                  {/* BẢNG CON: CHI TIẾT MÓN ĂN TRONG ĐƠN HÀNG */}
                  <div style={{ marginBottom: 16 }}>
                    <Title level={5} style={{ marginBottom: 8, color: '#431407' }}>
                      🍱 Bảng danh sách món ăn ({(selectedOrder.chiTiets || selectedOrder.chiTietDonHangs || []).length} món)
                    </Title>
                    <Table
                      columns={orderItemColumns}
                      dataSource={selectedOrder.chiTiets || selectedOrder.chiTietDonHangs || []}
                      rowKey={(item, idx) => item.maChiTietDonHang || idx}
                      pagination={false}
                      size="small"
                      bordered
                    />
                  </div>

                  {/* TỔNG KẾT THANH TOÁN */}
                  <div style={{ background: '#fff7ed', padding: 14, borderRadius: 10, border: '1px solid #fed7aa', marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text>Tiền món ăn:</Text>
                      <Text strong>{formatVnd(selectedOrder.tienHang || 0)}</Text>
                    </div>
                    {Number(selectedOrder.tienGiamGia) > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text>Giảm giá voucher:</Text>
                        <Text style={{ color: '#16a34a', fontWeight: 'bold' }}>
                          -{formatVnd(selectedOrder.tienGiamGia)}
                        </Text>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text>Phí vận chuyển:</Text>
                      <Text>{formatVnd(selectedOrder.phiVanChuyen || 0)}</Text>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #fed7aa', paddingTop: 6, marginTop: 4 }}>
                      <Text strong style={{ fontSize: 14 }}>Tổng thanh toán:</Text>
                      <Text strong style={{ fontSize: 17, color: '#ea580c' }}>
                        {formatVnd(selectedOrder.tongTienThanhToan || 0)}
                      </Text>
                    </div>
                  </div>

                  {/* TIMELINE LỊCH SỬ XỬ LÝ ĐƠN HÀNG */}
                  {selectedOrder.lichSus && selectedOrder.lichSus.length > 0 && (
                    <div>
                      <Title level={5} style={{ marginBottom: 10, color: '#431407' }}>⏱️ Lịch sử xử lý đơn hàng</Title>
                      <Timeline
                        items={selectedOrder.lichSus.map((hist) => ({
                          color: hist.trangThai === 'da_giao' ? 'green' : hist.trangThai === 'da_huy' ? 'red' : 'blue',
                          children: (
                            <div>
                              <Text strong>{statusLabels[hist.trangThai] || hist.trangThai}</Text>
                              {hist.ghiChu ? <span style={{ color: '#64748b', marginLeft: 8 }}>({hist.ghiChu})</span> : null}
                              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                                {hist.ngayTao ? dayjs(hist.ngayTao).format('DD/MM/YYYY HH:mm:ss') : ''}
                              </div>
                            </div>
                          )
                        }))}
                      />
                    </div>
                  )}
                </div>
              )}
            </Card>
          </Col>
        )}
      </Row>
    </div>
  );
}
