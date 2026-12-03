import React, { useState, useEffect } from 'react';
import {
  Card,
  Tag,
  Typography,
  Button,
  Space,
  Steps,
  Skeleton,
  Alert,
  Image,
  Row,
  Col,
  Divider,
  Modal,
  Radio,
  Input,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CarOutlined,
  CloseCircleOutlined,
  EnvironmentOutlined,
  UserOutlined,
  StarFilled,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useOrderDetailQuery, useCancelOrder } from '../../features/orders/hooks';
import ReviewModal from '../../features/orders/ReviewModal';
import { formatVnd, formatDate } from '../../shared/utils/formatters';

const { Title, Text, Paragraph } = Typography;

const statusConfig = {
  cho_xac_nhan: { label: 'Chờ xác nhận', color: 'gold', step: 0 },
  da_xac_nhan: { label: 'Đã xác nhận', color: 'blue', step: 1 },
  dang_chuan_bi: { label: 'Đang chuẩn bị', color: 'blue', step: 1 },
  dang_giao: { label: 'Đang giao hàng', color: 'cyan', step: 2 },
  da_giao: { label: 'Giao thành công', color: 'green', step: 3 },
  da_huy: { label: 'Đã hủy', color: 'red', step: -1 },
};

const CANCEL_REASONS = [
  'Tôi muốn thay đổi món ăn',
  'Tôi muốn đổi địa chỉ nhận hàng',
  'Thời gian giao hàng không phù hợp',
  'Tìm thấy giá rẻ hơn ở nơi khác',
];

export default function OrderDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const { data: order, isLoading, isError, refetch } = useOrderDetailQuery(id);
  const { mutateAsync: cancelOrder, isPending: isCancelling } = useCancelOrder();

  const [reviewItem, setReviewItem] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState('');

  useEffect(() => {
    if (
      searchParams.get('review') === '1' &&
      order?.trangThaiDonHang === 'da_giao' &&
      Array.isArray(order?.chiTiets)
    ) {
      const unrated = order.chiTiets.find((ct) => !ct.daDanhGia);
      if (unrated) {
        setReviewItem(unrated);
        setReviewOpen(true);
      }
      setSearchParams({}, { replace: true });
    }
  }, [order, searchParams, setSearchParams]);

  if (isLoading) {
    return (
      <div style={{ maxWidth: 1000, margin: '0 auto', padding: '24px 0' }}>
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div style={{ maxWidth: 720, margin: '40px auto' }}>
        <Alert
          type="error"
          showIcon
          message="Không tìm thấy đơn hàng"
          description="Đơn hàng không tồn tại hoặc bạn không có quyền xem đơn hàng này."
          action={
            <Button type="primary" onClick={() => navigate('/don-hang')}>
              Quay lại đơn hàng
            </Button>
          }
        />
      </div>
    );
  }

  const statusInfo = statusConfig[order.trangThaiDonHang] || {
    label: order.trangThaiDonHang,
    color: 'default',
    step: 0,
  };
  const isCancelled = order.trangThaiDonHang === 'da_huy';
  const canCancel = order.trangThaiDonHang === 'cho_xac_nhan';
  const isPaid = order.trangThaiThanhToan === 'da_thanh_toan';
  const isDelivered = order.trangThaiDonHang === 'da_giao';

  const handleConfirmCancel = async () => {
    const finalReason = cancelReason === 'Khác' ? customReason.trim() || 'Lý do khác' : cancelReason;
    try {
      await cancelOrder({ id: order.maDonHang, lyDoHuy: finalReason });
      message.success(`Đã hủy đơn hàng #${order.maCode || ''} thành công!`);
      setCancelModalOpen(false);
      refetch();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể hủy đơn hàng này');
    }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/don-hang')}
            style={{ color: '#ea580c', fontWeight: 700, paddingLeft: 0 }}
          >
            Quay lại danh sách đơn hàng
          </Button>
          <Title level={2} style={{ margin: '4px 0 0', color: '#431407', fontWeight: 800 }}>
            Đơn hàng #{order.maCode || order.maDonHang?.substring(0, 8).toUpperCase()}
          </Title>
          <Text type="secondary">
            <ClockCircleOutlined style={{ marginRight: 6 }} />
            Đặt lúc {formatDate(order.ngayTao)}
          </Text>
        </div>

        <Space>
          <Tag color={isPaid ? 'green' : 'orange'} style={{ fontWeight: 700, padding: '4px 10px', borderRadius: 8 }}>
            {isPaid ? 'ĐÃ THANH TOÁN' : 'CHƯA THANH TOÁN'}
          </Tag>
          <Tag color={statusInfo.color} style={{ fontWeight: 800, padding: '4px 12px', fontSize: 13, borderRadius: 8 }}>
            {statusInfo.label}
          </Tag>
        </Space>
      </div>

      {/* Progress Timeline */}
      <Card style={{ borderRadius: 18, border: '1px solid #fed7aa' }}>
        {isCancelled ? (
          <Alert
            type="error"
            showIcon
            icon={<CloseCircleOutlined />}
            message="Đơn hàng đã bị hủy"
            description={order.ghiChu || 'Đơn hàng này đã được hủy.'}
          />
        ) : (
          <Steps
            current={statusInfo.step}
            items={[
              { title: 'Chờ xác nhận', description: 'Đã tiếp nhận đơn', icon: <ClockCircleOutlined /> },
              { title: 'Đã xác nhận', description: 'Đang chuẩn bị món', icon: <CheckCircleOutlined /> },
              { title: 'Đang giao hàng', description: 'Shipper đang giao', icon: <CarOutlined /> },
              { title: 'Giao thành công', description: 'Hoàn tất đơn hàng', icon: <CheckCircleOutlined /> },
            ]}
          />
        )}
      </Card>

      <Row gutter={[20, 20]}>
        {/* Items & Review */}
        <Col xs={24} lg={15}>
          <Card
            title={<span style={{ fontWeight: 800, color: '#431407' }}>📦 Món ăn đã đặt ({order.chiTiets?.length || 0})</span>}
            style={{ borderRadius: 18, border: '1px solid #fed7aa' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(order.chiTiets || []).map((ct) => (
                <div
                  key={ct.maChiTietDonHang || ct.maSanPham}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    background: '#fafaf9',
                    borderRadius: 12,
                    border: '1px solid #f5f5f4',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 200 }}>
                    <Image
                      src={ct.hinhAnhDaiDien || '/logo.png'}
                      fallback="/logo.png"
                      alt={ct.tenSanPham}
                      preview={false}
                      width={56}
                      height={56}
                      style={{ borderRadius: 10, objectFit: 'cover' }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <Link to={`/san-pham/${ct.maSanPham}`}>
                        <div style={{ fontWeight: 700, color: '#292524' }}>{ct.tenSanPham}</div>
                      </Link>
                      <Text type="secondary" style={{ fontSize: '0.84rem' }}>
                        {formatVnd(ct.donGia)} × {ct.soLuong}
                      </Text>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Text strong style={{ color: '#dc2626', fontSize: '1rem' }}>
                      {formatVnd(ct.thanhTien || ct.donGia * ct.soLuong)}
                    </Text>

                    {isDelivered && (
                      ct.daDanhGia ? (
                        <Tag color="green" style={{ margin: 0, fontWeight: 700, borderRadius: 8 }}>
                          ✓ Đã đánh giá
                        </Tag>
                      ) : (
                        <Button
                          size="small"
                          type="primary"
                          icon={<StarFilled />}
                          onClick={() => {
                            setReviewItem(ct);
                            setReviewOpen(true);
                          }}
                          style={{ background: '#f59e0b', borderColor: '#f59e0b', borderRadius: 8, fontWeight: 700 }}
                        >
                          Đánh giá
                        </Button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        {/* Shipping & Pricing Summary */}
        <Col xs={24} lg={9}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Card
              title={<span style={{ fontWeight: 800, color: '#431407' }}>📍 Thông tin giao hàng</span>}
              style={{ borderRadius: 18, border: '1px solid #fed7aa' }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.92rem' }}>
                <div>
                  <UserOutlined style={{ color: '#ea580c', marginRight: 6 }} />
                  <strong>{order.tenNguoiNhan}</strong> • {order.sdtNguoiNhan}
                </div>
                <div>
                  <EnvironmentOutlined style={{ color: '#ea580c', marginRight: 6 }} />
                  {order.diaChiGiaoHang}
                </div>
                {order.ghiChu && (
                  <Text type="secondary" italic>Ghi chú: "{order.ghiChu}"</Text>
                )}
              </div>
            </Card>

            <Card
              title={<span style={{ fontWeight: 800, color: '#431407' }}>🧾 Thanh toán</span>}
              style={{ borderRadius: 18, border: '1px solid #fed7aa' }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">Tiền hàng:</Text>
                  <Text strong>{formatVnd(order.tienHang)}</Text>
                </div>
                {order.tienGiamGia > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a' }}>
                    <span>Giảm giá voucher:</span>
                    <strong>-{formatVnd(order.tienGiamGia)}</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">Phí vận chuyển:</Text>
                  <Text strong>{formatVnd(order.phiVanChuyen)}</Text>
                </div>
                <Divider style={{ margin: '6px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <Text strong style={{ fontSize: '1rem' }}>Tổng thanh toán:</Text>
                  <span style={{ fontSize: '1.4rem', fontWeight: 900, color: '#dc2626' }}>
                    {formatVnd(order.tongTienThanhToan)}
                  </span>
                </div>

                {canCancel && (
                  <Button
                    danger
                    block
                    onClick={() => setCancelModalOpen(true)}
                    style={{ marginTop: 8, borderRadius: 10, fontWeight: 700 }}
                  >
                    Hủy đơn hàng
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </Col>
      </Row>

      <ReviewModal
        open={reviewOpen}
        item={reviewItem}
        onClose={() => setReviewOpen(false)}
        onSuccess={() => refetch()}
      />

      <Modal
        title={
          <Space style={{ color: '#dc2626' }}>
            <ExclamationCircleOutlined />
            <span>Xác nhận hủy đơn hàng #{order.maCode || ''}</span>
          </Space>
        }
        open={cancelModalOpen}
        onCancel={() => setCancelModalOpen(false)}
        confirmLoading={isCancelling}
        onOk={handleConfirmCancel}
        okText="Xác nhận hủy"
        cancelText="Đóng"
        okButtonProps={{ danger: true }}
      >
        <Paragraph>Vui lòng chọn lý do hủy đơn:</Paragraph>
        <Radio.Group
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          {CANCEL_REASONS.map((r) => (
            <Radio key={r} value={r}>{r}</Radio>
          ))}
          <Radio value="Khác">Lý do khác...</Radio>
        </Radio.Group>
        {cancelReason === 'Khác' && (
          <Input.TextArea
            rows={3}
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            placeholder="Nhập lý do hủy của bạn..."
            style={{ marginTop: 10 }}
          />
        )}
      </Modal>
    </div>
  );
}
