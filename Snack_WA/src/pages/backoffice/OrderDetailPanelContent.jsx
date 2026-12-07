import React from 'react';
import {
  Button,
  Descriptions,
  Image,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import {
  CarOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { formatVnDateTime, formatVnd } from '../../shared/utils/formatters';

const { Title, Text } = Typography;
const { Option } = Select;

export const ORDER_STATUS_COLORS = {
  cho_xac_nhan: 'orange',
  da_xac_nhan: 'blue',
  dang_giao: 'cyan',
  da_giao: 'green',
  da_huy: 'red',
};

export const ORDER_STATUS_LABELS = {
  cho_xac_nhan: 'Chờ xác nhận',
  da_xac_nhan: 'Đã xác nhận',
  dang_giao: 'Đang giao',
  da_giao: 'Đã giao',
  da_huy: 'Đã hủy',
};

export const PAYMENT_STATUS_COLORS = {
  chua_thanh_toan: 'orange',
  da_thanh_toan: 'green',
  da_hoan_tien: 'default',
};

export const PAYMENT_STATUS_LABELS = {
  chua_thanh_toan: 'Chưa thanh toán',
  da_thanh_toan: 'Đã thanh toán',
  da_hoan_tien: 'Đã hoàn tiền',
};

export const PAYMENT_METHOD_LABELS = {
  cod: 'COD (Tiền mặt)',
  chuyen_khoan: 'Chuyển khoản',
  vi_dien_tu: 'Ví điện tử',
  the: 'Thẻ ngân hàng',
};

export const ALLOWED_NEXT_ORDER_STATES = {
  cho_xac_nhan: ['cho_xac_nhan', 'da_xac_nhan', 'da_huy'],
  da_xac_nhan: ['da_xac_nhan', 'dang_giao', 'da_huy'],
  dang_giao: ['dang_giao', 'da_giao'],
  da_giao: ['da_giao'],
  da_huy: ['da_huy'],
};

const orderItemColumns = [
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

export default function OrderDetailPanelContent({
  order,
  loading = false,
  isUpdatingStatus = false,
  isUpdatingPayment = false,
  isGeneratingInvoice = false,
  isCancelling = false,
  onStatusChange,
  onPaymentChange,
  onGenerateInvoice,
  onCancelOrder,
}) {
  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
        <div style={{ marginTop: 14, color: '#64748b' }}>
          Đang tải dữ liệu chi tiết đơn hàng từ máy chủ...
        </div>
      </div>
    );
  }

  if (!order) return null;

  const isCod = (order.phuongThucThanhToan || 'cod').toLowerCase() === 'cod';
  const items = order.chiTiets || order.chiTietDonHangs || [];

  const handleSelectStatus = (newStatus) => {
    if (newStatus === order.trangThaiDonHang) return;
    if (newStatus === 'da_giao') {
      Modal.confirm({
        title: isCod ? 'Xác nhận đã giao đơn hàng COD?' : 'Xác nhận đã giao đơn hàng?',
        content: isCod
          ? 'Đơn thanh toán COD: khi xác nhận đã giao, hệ thống sẽ tự động ghi nhận Đã thanh toán và tự động lập hóa đơn bán hàng.'
          : 'Hệ thống sẽ chuyển trạng thái sang Đã giao và tự động lập hóa đơn bán hàng (nếu chưa có).',
        okText: 'Xác nhận đã giao',
        cancelText: 'Hủy',
        okButtonProps: { style: { background: '#059669', borderColor: '#059669' } },
        onOk: () => onStatusChange?.(order.maDonHang, order.trangThaiDonHang, 'da_giao'),
      });
      return;
    }
    if (newStatus === 'da_huy') {
      Modal.confirm({
        title: 'Hủy đơn hàng này?',
        content: 'Tồn kho sản phẩm sẽ được tự động hoàn lại.',
        okText: 'Hủy đơn',
        cancelText: 'Quay lại',
        okButtonProps: { danger: true },
        onOk: () => onCancelOrder?.(order.maDonHang),
      });
      return;
    }
    onStatusChange?.(order.maDonHang, order.trangThaiDonHang, newStatus);
  };

  return (
    <div>
      {/* Đầu khung: Mã đơn, tổng phải trả và thao tác tiếp theo */}
      <div
        style={{
          background: '#fff7ed',
          padding: '12px 14px',
          borderRadius: 10,
          border: '1px solid #fed7aa',
          marginBottom: 14,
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
              Mã đơn #{order.maCode || order.maDonHang?.slice(0, 8)}
            </Text>
            <Text strong style={{ fontSize: 20, color: '#c2410c' }}>
              {formatVnd(order.tongTienThanhToan || 0)}
            </Text>
          </div>
          <Space wrap size={6}>
            <Tag
              color={PAYMENT_STATUS_COLORS[order.trangThaiThanhToan] || 'orange'}
              style={{ fontWeight: 600, borderRadius: 6 }}
            >
              {PAYMENT_STATUS_LABELS[order.trangThaiThanhToan] || order.trangThaiThanhToan}
            </Tag>
            <Tag
              color={ORDER_STATUS_COLORS[order.trangThaiDonHang]}
              style={{ fontWeight: 700, borderRadius: 6 }}
            >
              {ORDER_STATUS_LABELS[order.trangThaiDonHang] || order.trangThaiDonHang}
            </Tag>
          </Space>
        </div>

        {/* Thao tác tiếp theo */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
            paddingTop: 10,
            borderTop: '1px solid #fed7aa',
          }}
        >
          {order.trangThaiDonHang === 'cho_xac_nhan' && (
            <Button
              type="primary"
              size="small"
              icon={<CheckCircleOutlined />}
              style={{ background: '#16a34a', borderColor: '#16a34a' }}
              onClick={() => onStatusChange?.(order.maDonHang, 'cho_xac_nhan', 'da_xac_nhan')}
              loading={isUpdatingStatus}
            >
              Xác nhận đơn
            </Button>
          )}

          {order.trangThaiDonHang === 'da_xac_nhan' && (
            <Button
              type="primary"
              size="small"
              icon={<CarOutlined />}
              style={{ background: '#2563eb', borderColor: '#2563eb' }}
              onClick={() => onStatusChange?.(order.maDonHang, 'da_xac_nhan', 'dang_giao')}
              loading={isUpdatingStatus}
            >
              Chuyển sang đang giao
            </Button>
          )}

          {order.trangThaiDonHang === 'dang_giao' && (
            <Popconfirm
              title={isCod ? 'Xác nhận đã giao đơn COD?' : 'Xác nhận đã giao đơn hàng?'}
              description={
                isCod
                  ? 'Đơn thanh toán COD: hệ thống sẽ tự động ghi nhận Đã thanh toán và lập hóa đơn bán hàng.'
                  : 'Hệ thống sẽ cập nhật Đã giao và tự động lập hóa đơn (nếu chưa có).'
              }
              onConfirm={() => onStatusChange?.(order.maDonHang, 'dang_giao', 'da_giao')}
              okText="Xác nhận đã giao"
              cancelText="Hủy"
              okButtonProps={{ style: { background: '#059669', borderColor: '#059669' } }}
            >
              <Button
                type="primary"
                size="small"
                icon={<CheckOutlined />}
                style={{ background: '#059669', borderColor: '#059669' }}
                loading={isUpdatingStatus}
              >
                Xác nhận đã giao
              </Button>
            </Popconfirm>
          )}

          {order.trangThaiDonHang === 'da_giao' && !order.hoaDon && onGenerateInvoice && (
            <Button
              type="primary"
              size="small"
              icon={<FileTextOutlined />}
              style={{ background: '#0284c7', borderColor: '#0284c7' }}
              onClick={() => onGenerateInvoice(order.maDonHang)}
              loading={isGeneratingInvoice}
            >
              Xuất hóa đơn
            </Button>
          )}

          {['cho_xac_nhan', 'da_xac_nhan'].includes(order.trangThaiDonHang) && onCancelOrder && (
            <Popconfirm
              title="Hủy đơn hàng này?"
              description="Tồn kho sẽ được tự động hoàn lại."
              onConfirm={() => onCancelOrder(order.maDonHang)}
              okText="Hủy đơn"
              cancelText="Quay lại"
              okButtonProps={{ danger: true }}
            >
              <Button
                danger
                size="small"
                icon={<CloseCircleOutlined />}
                loading={isCancelling}
              >
                Hủy đơn
              </Button>
            </Popconfirm>
          )}
        </div>

        {/* Điều chỉnh thủ công trạng thái / thanh toán */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginTop: 10,
            paddingTop: 10,
            borderTop: '1px dashed #fed7aa',
          }}
        >
          <Space direction="vertical" size={2}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Chuyển trạng thái đơn:
            </Text>
            <Select
              value={order.trangThaiDonHang}
              onChange={handleSelectStatus}
              disabled={order.trangThaiDonHang === 'da_giao' || order.trangThaiDonHang === 'da_huy'}
              loading={isUpdatingStatus}
              size="small"
              style={{ width: 165 }}
            >
              {Object.keys(ORDER_STATUS_LABELS).map((key) => {
                const allowed = ALLOWED_NEXT_ORDER_STATES[order.trangThaiDonHang] || [
                  order.trangThaiDonHang,
                ];
                return (
                  <Option key={key} value={key} disabled={!allowed.includes(key)}>
                    {ORDER_STATUS_LABELS[key]}
                  </Option>
                );
              })}
            </Select>
          </Space>

          <Space direction="vertical" size={2}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Trạng thái thanh toán:
            </Text>
            <Select
              value={order.trangThaiThanhToan === 'da_thanh_toan'}
              onChange={(val) => onPaymentChange?.(order.maDonHang, val)}
              disabled={
                order.trangThaiDonHang === 'da_huy' ||
                order.trangThaiThanhToan !== 'chua_thanh_toan'
              }
              loading={isUpdatingPayment}
              size="small"
              style={{ width: 165 }}
            >
              <Option value={false}>Chưa thanh toán</Option>
              <Option value={true}>Đã thanh toán</Option>
            </Select>
          </Space>
        </div>
      </div>

      {/* Thông tin người nhận, điện thoại, địa chỉ, ghi chú */}
      <Descriptions
        title={
          <span style={{ color: '#431407', fontWeight: 700, fontSize: 13 }}>
            Thông tin giao nhận
          </span>
        }
        bordered
        size="small"
        column={{ xs: 1, sm: 2 }}
        style={{ marginBottom: 16 }}
      >
        <Descriptions.Item label="Người nhận">
          <Text strong>{order.tenNguoiNhan}</Text>
        </Descriptions.Item>
        <Descriptions.Item label="Điện thoại">
          <a href={`tel:${order.sdtNguoiNhan}`} style={{ color: '#2563eb', fontWeight: 600 }}>
            {order.sdtNguoiNhan}
          </a>
        </Descriptions.Item>
        <Descriptions.Item label="Địa chỉ" span={2}>
          <Text>{order.diaChiGiaoHang || 'Tại quầy / Cửa hàng'}</Text>
        </Descriptions.Item>
        <Descriptions.Item label="Phương thức TT">
          <Tag color="purple">
            {PAYMENT_METHOD_LABELS[order.phuongThucThanhToan] ||
              order.phuongThucThanhToan?.toUpperCase() ||
              'COD'}
          </Tag>
        </Descriptions.Item>
        <Descriptions.Item label="Ngày tạo">
          {formatVnDateTime(order.ngayTao)}
        </Descriptions.Item>
        <Descriptions.Item label="Ghi chú" span={2}>
          {order.ghiChu ? (
            <Text style={{ fontStyle: 'italic', color: '#b45309' }}>{order.ghiChu}</Text>
          ) : (
            <Text type="secondary">Không có ghi chú</Text>
          )}
        </Descriptions.Item>
        {order.hoaDon && (
          <Descriptions.Item label="Hóa đơn liên quan" span={2}>
            <Space wrap>
              <Tag color="cyan" style={{ fontWeight: 700 }}>
                {order.hoaDon.soHoaDon}
              </Tag>
              <Text type="secondary" style={{ fontSize: 12 }}>
                (Xuất lúc {formatVnDateTime(order.hoaDon.ngayXuatHoaDon)})
              </Text>
              <Link
                to={`/van-hanh/hoa-don?search=${encodeURIComponent(order.hoaDon.soHoaDon)}&selected=${encodeURIComponent(order.hoaDon.soHoaDon)}`}
              >
                <Button size="small" type="link" style={{ padding: 0 }}>
                  Tra cứu hóa đơn
                </Button>
              </Link>
            </Space>
          </Descriptions.Item>
        )}
      </Descriptions>

      {/* Bảng món */}
      <div style={{ marginBottom: 16 }}>
        <Title level={5} style={{ marginBottom: 8, color: '#431407' }}>
          Danh sách món ({items.length} món)
        </Title>
        <Table
          columns={orderItemColumns}
          dataSource={items}
          rowKey={(item, idx) => item.maChiTietDonHang || item.maSanPham || idx}
          pagination={false}
          size="small"
          bordered
          scroll={{ x: 'max-content' }}
        />
      </div>

      {/* Tổng kết tiền: Tiền hàng, giảm giá, phí giao, tổng phải trả */}
      <div
        style={{
          background: '#fff7ed',
          padding: 14,
          borderRadius: 10,
          border: '1px solid #fed7aa',
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text>Tiền hàng:</Text>
          <Text strong>{formatVnd(order.tienHang || 0)}</Text>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text>Giảm giá:</Text>
          <Text style={{ color: Number(order.tienGiamGia) > 0 ? '#16a34a' : undefined, fontWeight: 600 }}>
            {Number(order.tienGiamGia) > 0 ? `-${formatVnd(order.tienGiamGia)}` : formatVnd(0)}
          </Text>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text>Phí giao hàng:</Text>
          <Text>{formatVnd(order.phiVanChuyen || 0)}</Text>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid #fed7aa',
            paddingTop: 6,
            marginTop: 4,
          }}
        >
          <Text strong style={{ fontSize: 14 }}>
            Tổng phải trả:
          </Text>
          <Text strong style={{ fontSize: 17, color: '#ea580c' }}>
            {formatVnd(order.tongTienThanhToan || 0)}
          </Text>
        </div>
      </div>

      {/* Lịch sử xử lý */}
      {order.lichSus && order.lichSus.length > 0 && (
        <div>
          <Title level={5} style={{ marginBottom: 10, color: '#431407' }}>
            Lịch sử xử lý
          </Title>
          <Timeline
            items={order.lichSus.map((hist) => ({
              color:
                hist.trangThai === 'da_giao'
                  ? 'green'
                  : hist.trangThai === 'da_huy'
                    ? 'red'
                    : 'blue',
              children: (
                <div>
                  <Text strong>{ORDER_STATUS_LABELS[hist.trangThai] || hist.trangThai}</Text>
                  {hist.tenNguoiThucHien && (
                    <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                      bởi {hist.tenNguoiThucHien}
                    </Text>
                  )}
                  {hist.ghiChu ? (
                    <span style={{ color: '#64748b', marginLeft: 8 }}>({hist.ghiChu})</span>
                  ) : null}
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    {formatVnDateTime(hist.ngayTao, { withSeconds: true, fallback: '' })}
                  </div>
                </div>
              ),
            }))}
          />
        </div>
      )}
    </div>
  );
}
