const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});

export const formatVnd = (value) => vndFormatter.format(Number(value) || 0);

export const getOrderStatusInfo = (status) => {
  switch (status) {
    case 'cho_xac_nhan':
      return { label: 'Chờ xác nhận', bg: '#fef3c7', color: '#b45309' };
    case 'da_xac_nhan':
    case 'dang_chuan_bi':
      return { label: 'Đã xác nhận', bg: '#dbeafe', color: '#1d4ed8' };
    case 'dang_giao':
      return { label: 'Đang giao hàng', bg: '#e0e7ff', color: '#4338ca' };
    case 'da_giao':
      return { label: 'Đã giao hàng', bg: '#dcfce7', color: '#15803d' };
    case 'da_huy':
      return { label: 'Đã hủy', bg: '#fee2e2', color: '#b91c1c' };
    default: {
      const clean = (status || '')
        .replace(/da_xac_nhan/gi, 'Đã xác nhận')
        .replace(/dang_giao/gi, 'Đang giao hàng')
        .replace(/da_giao/gi, 'Đã giao hàng')
        .replace(/da_huy/gi, 'Đã hủy')
        .replace(/cho_xac_nhan/gi, 'Chờ xác nhận');
      return { label: clean || 'Đang xử lý', bg: '#f1f5f9', color: '#475569' };
    }
  }
};
