import { useQuery } from '@tanstack/react-query';
import * as api from './api';

export const useRevenueReport = (params) => useQuery({ 
  queryKey: ['report-revenue', params], 
  queryFn: () => api.getRevenueReport(params) 
});

export const useThuChiTheoThang = (params) => useQuery({
  queryKey: ['report-thu-chi-thang', params],
  queryFn: () => api.getThuChiTheoThang(params)
});

export const useTopProductsReport = (params) => useQuery({ 
  queryKey: ['report-top-products', params], 
  queryFn: () => api.getTopProductsReport(params) 
});

export const useTopKhachHangReport = (params) => useQuery({
  queryKey: ['report-top-khach-hang', params],
  queryFn: () => api.getTopKhachHangReport(params)
});

// a) Báo cáo theo khoảng ngày
export const useDateRangeReport = (params) => useQuery({
  queryKey: ['report-date-range', params],
  queryFn: () => api.getDateRangeReport(params)
});

// b) Báo cáo Thu - Chi - Lợi nhuận theo Quý và Năm
export const useQuarterProfitReport = (params) => useQuery({
  queryKey: ['report-quarter-profit', params],
  queryFn: () => api.getQuarterProfitReport(params)
});

// c) Báo cáo theo Nhân viên & Năm / Quý & Năm / Khách hàng & Năm
export const useEmployeeReport = (params) => useQuery({
  queryKey: ['report-employee-yearly', params],
  queryFn: () => api.getEmployeeReport(params)
});

export const useEmployeeQuarterReport = (params) => useQuery({
  queryKey: ['report-employee-quarter', params],
  queryFn: () => api.getEmployeeQuarterReport(params)
});

export const useCustomerReport = (params) => useQuery({
  queryKey: ['report-customer-yearly', params],
  queryFn: () => api.getCustomerReport(params)
});

// d) Báo cáo Sản phẩm theo Quý và Năm
export const useProductQuarterReport = (params) => useQuery({
  queryKey: ['report-product-quarter', params],
  queryFn: () => api.getProductQuarterReport(params)
});

// Phân tích theo kỳ (Sản phẩm / Nhân viên / Khách hàng × Quý / Tháng)
export const usePeriodAnalysisReport = (params) => useQuery({
  queryKey: ['report-period-analysis', params],
  queryFn: ({ signal }) => api.getPeriodAnalysisReport(params, { signal })
});
