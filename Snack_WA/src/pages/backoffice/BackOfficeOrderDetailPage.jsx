import React from 'react';
import { Alert, Button, Card, Space, Spin, Typography } from 'antd';
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  useCancelOrder,
  useGenerateInvoice,
  useOrderDetailQuery,
  useUpdateOrderPayment,
  useUpdateOrderStatus,
} from '../../features/orders/hooks';
import OrderDetailPanelContent from './OrderDetailPanelContent';
import { App } from 'antd';

const { Title, Text } = Typography;

export default function BackOfficeOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { message } = App.useApp();

  const returnTo = location.state?.returnTo;
  const fromInvoice = Boolean(location.state?.fromInvoice);

  const { data: order, isLoading, isError, error, refetch } = useOrderDetailQuery(id);
  const { mutate: updateStatus, isPending: isUpdatingStatus } = useUpdateOrderStatus();
  const { mutate: updatePayment, isPending: isUpdatingPayment } = useUpdateOrderPayment();
  const { mutate: generateInvoice, isPending: isGeneratingInvoice } = useGenerateInvoice();
  const { mutate: cancelOrder, isPending: isCancelling } = useCancelOrder();

  const handleBack = () => {
    if (returnTo) {
      navigate(returnTo);
      return;
    }
    navigate('/van-hanh/don-hang');
  };

  const handleStatusChange = (orderId, currentStatus, newStatus) => {
    if (currentStatus === newStatus) return;
    updateStatus(
      { id: orderId, status: newStatus },
      {
        onSuccess: () => {
          message.success(
            newStatus === 'da_giao'
              ? 'Đã xác nhận giao hàng và tự động xuất hóa đơn!'
              : 'Cập nhật trạng thái đơn hàng thành công!'
          );
          refetch();
        },
        onError: (err) => {
          message.error(err?.response?.data?.message || 'Lỗi khi cập nhật trạng thái đơn hàng');
        },
      }
    );
  };

  const handlePaymentChange = (orderId, isPaid) => {
    const status = isPaid ? 'da_thanh_toan' : 'chua_thanh_toan';
    updatePayment(
      { id: orderId, payload: { trangThaiThanhToan: status } },
      {
        onSuccess: () => {
          message.success('Cập nhật trạng thái thanh toán thành công!');
          refetch();
        },
        onError: (err) => {
          message.error(err?.response?.data?.message || 'Lỗi khi cập nhật thanh toán');
        },
      }
    );
  };

  const handleGenerateInvoice = (orderId) => {
    generateInvoice(orderId, {
      onSuccess: () => {
        message.success('Đã xuất hóa đơn thành công!');
        refetch();
      },
      onError: (err) => {
        message.error(err?.response?.data?.message || 'Không thể xuất hóa đơn cho đơn hàng này');
      },
    });
  };

  const handleCancelOrder = (orderId) => {
    cancelOrder(
      { id: orderId, lyDoHuy: 'Hủy theo yêu cầu của quản lý Back-Office' },
      {
        onSuccess: () => {
          message.success('Đã hủy đơn hàng và hoàn trả tồn kho!');
          refetch();
        },
        onError: (err) => {
          message.error(err?.response?.data?.message || 'Không thể hủy đơn hàng');
        },
      }
    );
  };

  return (
    <div style={{ padding: 0, maxWidth: 1080, minWidth: 0, margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <Space wrap>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={handleBack}
            style={{ borderColor: '#fed7aa', color: '#9a3412', fontWeight: 600 }}
          >
            {fromInvoice ? 'Quay lại tra cứu hóa đơn' : 'Quay lại danh sách đơn hàng'}
          </Button>
          <div>
            <Title level={4} style={{ margin: 0, color: '#431407' }}>
              Chi tiết đơn hàng {order?.maCode ? `#${order.maCode}` : ''}
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Xem đầy đủ thông tin đơn hàng gốc, thanh toán, sản phẩm và lịch sử xử lý
            </Text>
          </div>
        </Space>
        <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isLoading}>
          Làm mới
        </Button>
      </div>

      {isError ? (
        <Alert
          type="error"
          showIcon
          message="Không tải được chi tiết đơn hàng"
          description={error?.response?.data?.message || 'Đơn hàng không tồn tại hoặc có lỗi kết nối.'}
          action={
            <Space>
              <Button size="small" onClick={() => refetch()}>
                Thử lại
              </Button>
              <Button size="small" type="primary" onClick={handleBack}>
                Quay lại
              </Button>
            </Space>
          }
        />
      ) : (
        <Card
          bordered={false}
          style={{ borderRadius: 14, boxShadow: '0 4px 16px rgba(124, 45, 18, 0.05)' }}
        >
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 60 }}>
              <Spin size="large" />
            </div>
          ) : (
            <OrderDetailPanelContent
              order={order}
              loading={false}
              isUpdatingStatus={isUpdatingStatus}
              isUpdatingPayment={isUpdatingPayment}
              isGeneratingInvoice={isGeneratingInvoice}
              isCancelling={isCancelling}
              onStatusChange={handleStatusChange}
              onPaymentChange={handlePaymentChange}
              onGenerateInvoice={handleGenerateInvoice}
              onCancelOrder={handleCancelOrder}
            />
          )}
        </Card>
      )}
    </div>
  );
}
