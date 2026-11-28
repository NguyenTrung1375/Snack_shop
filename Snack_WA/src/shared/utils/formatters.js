export const formatVnd = (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0);
export const formatDate = (value) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

export const flattenCategories = (list = [], depth = 0) => {
  if (!Array.isArray(list)) return [];
  let result = [];
  for (const item of list) {
    result.push({
      id: item.maLoaiSanPham || item.maLoai || item.id,
      name: `${'— '.repeat(depth)}${item.tenLoaiSanPham || item.tenLoai}`,
      rawName: item.tenLoaiSanPham || item.tenLoai,
      depth,
    });
    if (item.loaiCons && item.loaiCons.length > 0) {
      result = result.concat(flattenCategories(item.loaiCons, depth + 1));
    }
  }
  return result;
};
