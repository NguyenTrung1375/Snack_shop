import React, { useState, useEffect } from 'react';
import { Modal, Rate, Input, Typography, Image, message, Space } from 'antd';
import { StarFilled } from '@ant-design/icons';
import { useCreateReview } from '../catalog/hooks';

const { Text } = Typography;

const RATING_TEXTS = {
  1: 'Rất tệ',
  2: 'Chưa ngon',
  3: 'Bình thường',
  4: 'Ngon',
  5: 'Rất ngon / Tuyệt vời',
};

export default function ReviewModal({ open, item, onClose, onSuccess }) {
  const [soSao, setSoSao] = useState(5);
  const [binhLuan, setBinhLuan] = useState('');
  const { mutateAsync: createReview, isPending } = useCreateReview();

  useEffect(() => {
    if (open) {
      setSoSao(5);
      setBinhLuan('');
    }
  }, [open, item]);

  const handleSubmit = async () => {
    if (!item?.maChiTietDonHang) {
      message.error('Không tìm thấy chi tiết đơn hàng để đánh giá.');
      return;
    }
    if (!soSao || soSao < 1 || soSao > 5) {
      message.warning('Vui lòng chọn số sao từ 1 đến 5.');
      return;
    }

    try {
      const res = await createReview({
        maChiTietDonHang: item.maChiTietDonHang,
        maSanPham: item.maSanPham,
        soSao,
        binhLuan: binhLuan.trim() ? binhLuan.trim() : null,
      });
      message.success('Cảm ơn bạn đã gửi đánh giá món ăn! 🌟');
      if (onSuccess) onSuccess(res, item);
      onClose();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể gửi đánh giá món ăn.');
    }
  };

  return (
    <Modal
      open={open}
      title={
        <Space>
          <StarFilled style={{ color: '#f59e0b' }} />
          <span>Đánh giá món ăn</span>
        </Space>
      }
      onCancel={onClose}
      onOk={handleSubmit}
      okText="Gửi đánh giá"
      cancelText="Hủy"
      confirmLoading={isPending}
      okButtonProps={{
        style: { background: '#ea580c', borderColor: '#ea580c', fontWeight: 700 },
      }}
      destroyOnHidden
    >
      {item && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 8 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            background: '#fff7ed',
            borderRadius: 12,
            border: '1px solid #fed7aa',
          }}>
            <Image
              src={item.hinhAnhDaiDien || '/logo.png'}
              fallback="/logo.png"
              alt={item.tenSanPham}
              preview={false}
              width={54}
              height={54}
              style={{ borderRadius: 10, objectFit: 'cover' }}
            />
            <div>
              <div style={{ fontWeight: 800, color: '#292524' }}>{item.tenSanPham}</div>
              <Text type="secondary" style={{ fontSize: '0.82rem' }}>
                Bạn cảm thấy hương vị món này thế nào?
              </Text>
            </div>
          </div>

          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <Rate
              value={soSao}
              onChange={(val) => setSoSao(val || 5)}
              style={{ fontSize: 32, color: '#f59e0b' }}
            />
            <div style={{ marginTop: 6, fontWeight: 700, color: '#ea580c' }}>
              {RATING_TEXTS[soSao] || 'Vui lòng chọn số sao'}
            </div>
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Nhận xét của bạn (không bắt buộc):
            </Text>
            <Input.TextArea
              rows={4}
              maxLength={500}
              showCount
              value={binhLuan}
              onChange={(e) => setBinhLuan(e.target.value)}
              placeholder="Chia sẻ cảm nhận của bạn về hương vị, đóng gói..."
              style={{ borderRadius: 10 }}
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
