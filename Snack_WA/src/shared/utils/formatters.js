export const formatVnd = (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0);
export const formatDate = (value) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

const HAS_TIMEZONE_SUFFIX_RE = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i;
const ISO_DATETIME_NO_TZ_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

export const parseBackendUtcDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const raw = String(value).trim();
  if (!raw) return null;

  let normalized = raw;
  if (!HAS_TIMEZONE_SUFFIX_RE.test(raw) && ISO_DATETIME_NO_TZ_RE.test(raw)) {
    normalized = `${raw.replace(' ', 'T')}Z`;
  }

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatVnDateTime = (value, { withSeconds = false, fallback = '—' } = {}) => {
  const date = parseBackendUtcDate(value);
  if (!date) return fallback;

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  const base = `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
  return withSeconds ? `${base}:${get('second')}` : base;
};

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
