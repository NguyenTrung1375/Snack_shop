import React from 'react';
import { Alert, Card, Table } from 'antd';
import { useQueries } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getQuarterProfitReport } from '../../features/reports/api';
import { useProductQuarterReport } from '../../features/reports/hooks';
import { formatVnd } from '../../shared/utils/formatters';

const quarters = ['q1', 'q2', 'q3', 'q4'];
const colors = ['#1d4ed8', '#b45309', '#047857', '#9333ea'];
const amounts = quarters.map((key, i) => ({ title: `Quý ${i + 1}`, dataIndex: key, render: formatVnd }));

function RevenueChart({ rows, label }) {
  return <ResponsiveContainer width="100%" height={320}>
    <BarChart data={rows}><CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey={label} /><YAxis width={80} tickFormatter={n => (n / 1000000) + ' tr'} />
      <Tooltip formatter={formatVnd} /><Legend />
      {quarters.map((q, i) => <Bar key={q} dataKey={q} name={amounts[i].title} fill={colors[i]} />)}
    </BarChart>
  </ResponsiveContainer>;
}

export default function QuarterlySales({ year }) {
  const products = useProductQuarterReport({ nam: year });
  const years = [year - 2, year - 1, year];
  const reports = useQueries({ queries: years.map(nam => ({
    queryKey: ['report-quarter-profit', { nam }], queryFn: () => getQuarterProfitReport({ nam })
  })) });
  const top = (products.data?.items || []).slice(0, 10);
  const history = years.map((nam, i) => ({
    nam, ...reports[i].data?.rows?.find(row => row.maChiTieu === 'tong_thu')
  }));
  return <>
    <Card title={`Top 10 sản phẩm theo doanh thu năm ${year}`} loading={products.isPending}>
      {products.isError ? <Alert type="error" message="Không tải được doanh thu sản phẩm." /> : <>
        <RevenueChart rows={top} label="tenSanPham" />
        <Table rowKey="maSanPham" pagination={false} scroll={{ x: 720 }} dataSource={top}
          columns={[{ title: 'Sản phẩm', dataIndex: 'tenSanPham' }, ...amounts,
            { title: 'Cả năm', dataIndex: 'tongCong', render: formatVnd }]} />
      </>}
    </Card>
    <Card title="Tổng thu theo quý trong ba năm gần nhất" loading={reports.some(r => r.isPending)}>
      {reports.some(r => r.isError) ? <Alert type="error" message="Không tải được báo cáo ba năm." /> : <>
        <RevenueChart rows={history} label="nam" />
        <Table rowKey="nam" pagination={false} scroll={{ x: 600 }} dataSource={history}
          columns={[{ title: 'Năm', dataIndex: 'nam' }, ...amounts]} />
      </>}
    </Card>
  </>;
}
