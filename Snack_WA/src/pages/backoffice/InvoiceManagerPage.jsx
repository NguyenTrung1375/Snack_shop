import React, { useState, useRef } from 'react';
import { 
  Typography, 
  Card, 
  Input, 
  Button, 
  Space, 
  Descriptions, 
  Table, 
  Tag, 
  Image, 
  Spin,
  Row,
  Col,
  Empty
} from 'antd';
import { 
  SearchOutlined, 
  PrinterOutlined, 
  CloseOutlined, 
  EyeOutlined,
  CheckCircleOutlined
} from '@ant-design/icons';
import { useInvoices } from '../../features/orders/hooks';
import { getInvoice } from '../../features/orders/api';
import { formatVnd } from '../../shared/utils/formatters';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

export default function InvoiceManagerPage() {
  const [params, setParams] = useState({ page: 1, pageSize: 20, search: '' });
  const [searchInput, setSearchInput] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const detailRequest = useRef(0);
  const closeDetail = () => {
    detailRequest.current++;
    setSelectedInvoice(null);
    setLoadingDetail(false);
  };
  const [loadingDetail, setLoadingDetail] = useState(false);

  const { data, isLoading } = useInvoices(params);

  const handleSearch = () => {
    setParams((p) => ({ ...p, search: searchInput.trim(), page: 1 }));
  };

  const handleReset = () => {
    setSearchInput('');
    setParams({ page: 1, pageSize: 20, search: '' });
  };

  const showDetail = async (invoice) => {
    // If clicking the currently selected invoice, toggle close
    if (selectedInvoice?.maHoaDon === invoice.maHoaDon) {
      return;
    }
    const request = ++detailRequest.current;
    setSelectedInvoice(invoice);
    try {
      setLoadingDetail(true);
      const invoiceId = invoice.soHoaDon || invoice.maHoaDon;
      if (invoiceId) {
        const detail = await getInvoice(invoiceId);
        if (detail && request === detailRequest.current) {
          setSelectedInvoice(detail);
        }
      }
    } catch {
      // Use invoice as fallback
    } finally {
      if (request === detailRequest.current) setLoadingDetail(false);
    }
  };

  const escapeHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatReceiptVnd = (val) =>
    new Intl.NumberFormat('vi-VN').format(Math.round(Number(val) || 0)) + ' đ';

  const handlePrintInvoice = () => {
    if (!selectedInvoice) return;

    const items = selectedInvoice.chiTiets || [];
    const subTotal = items.reduce(
      (sum, item) => sum + Number(item.thanhTien || ((item.giaBan || item.donGia || 0) * item.soLuong)),
      0
    );
    const phiShip = Number(selectedInvoice.phiVanChuyen || 0);
    const giamGia = Number(selectedInvoice.tienGiamGia || 0);
    const grandTotal = Number(selectedInvoice.tongTienThanhToan || selectedInvoice.tongTien || subTotal);

    const paymentMap = {
      cod: 'Tiền mặt (COD)',
      chuyen_khoan: 'Chuyển khoản',
      vi_dien_tu: 'Ví điện tử',
      the: 'Thẻ ngân hàng'
    };
    const pttt = paymentMap[selectedInvoice.phuongThucThanhToan] || selectedInvoice.phuongThucThanhToan || 'COD';

    const itemsRowsHtml = items
      .map((item, idx) => {
        const unitPrice = Number(item.giaBan || item.donGia || 0);
        const lineTotal = Number(item.thanhTien || unitPrice * item.soLuong);
        return `
          <tr>
            <td class="col-name">${idx + 1}. ${escapeHtml(item.tenSanPham)}</td>
            <td class="col-qty">${item.soLuong}</td>
            <td class="col-price">${formatReceiptVnd(unitPrice)}</td>
            <td class="col-total">${formatReceiptVnd(lineTotal)}</td>
          </tr>
        `;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Hóa đơn ${escapeHtml(selectedInvoice.soHoaDon)}</title>
  <style>
    @page { margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px 0;
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #111;
      background: #fff;
      font-size: 12px;
      line-height: 1.45;
    }
    .receipt {
      width: 100%;
      max-width: 340px;
      margin: 0 auto;
      padding: 12px 14px;
    }
    .center { text-align: center; }
    .shop-name { font-size: 16px; font-weight: 800; letter-spacing: 0.4px; margin-bottom: 2px; }
    .shop-sub { font-size: 11px; color: #444; }
    .divider { border-top: 1px dashed #333; margin: 10px 0; }
    .title { font-size: 14px; font-weight: 800; text-transform: uppercase; margin: 4px 0 8px; }
    .meta { width: 100%; font-size: 11.5px; border-collapse: collapse; }
    .meta td { padding: 2px 0; vertical-align: top; }
    .meta td:first-child { color: #444; width: 92px; white-space: nowrap; }
    .meta td:last-child { font-weight: 600; text-align: right; word-break: break-word; }
    .items { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 4px; }
    .items th {
      border-top: 1px solid #111;
      border-bottom: 1px solid #111;
      padding: 5px 2px;
      font-weight: 700;
      text-align: left;
    }
    .items td { padding: 5px 2px; border-bottom: 1px dotted #ccc; vertical-align: top; }
    .col-qty, .items th.col-qty { text-align: center; width: 32px; }
    .col-price, .items th.col-price { text-align: right; white-space: nowrap; }
    .col-total, .items th.col-total { text-align: right; font-weight: 600; white-space: nowrap; }
    .summary { width: 100%; font-size: 12px; border-collapse: collapse; margin-top: 6px; }
    .summary td { padding: 3px 0; }
    .summary td:last-child { text-align: right; font-weight: 600; }
    .grand td {
      padding-top: 7px;
      border-top: 1.5px solid #111;
      font-size: 14px;
      font-weight: 800;
    }
    .footer { margin-top: 14px; text-align: center; font-size: 11.5px; color: #333; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="shop-name">SNACKSHOP</div>
      <div class="shop-sub">Thế Giới Ăn Vặt • TP. Hồ Chí Minh</div>
      <div class="divider"></div>
      <div class="title">Hóa Đơn Bán Hàng</div>
    </div>

    <table class="meta">
      <tr><td>Số hóa đơn:</td><td>${escapeHtml(selectedInvoice.soHoaDon)}</td></tr>
      <tr><td>Mã đơn hàng:</td><td>#${escapeHtml(selectedInvoice.maCodeDonHang || selectedInvoice.maDonHang?.slice(0, 8))}</td></tr>
      <tr><td>Ngày xuất:</td><td>${selectedInvoice.ngayXuatHoaDon ? dayjs(selectedInvoice.ngayXuatHoaDon).format('DD/MM/YYYY HH:mm') : '—'}</td></tr>
      <tr><td>Nhân viên:</td><td>${escapeHtml(selectedInvoice.tenNhanVien || 'Hệ thống')}</td></tr>
      <tr><td>Khách hàng:</td><td>${escapeHtml(selectedInvoice.tenKhachHang || 'Khách vãng lai')}</td></tr>
      ${selectedInvoice.sdtKhachHang ? `<tr><td>Điện thoại:</td><td>${escapeHtml(selectedInvoice.sdtKhachHang)}</td></tr>` : ''}
      ${selectedInvoice.diaChiGiaoHang ? `<tr><td>Địa chỉ:</td><td>${escapeHtml(selectedInvoice.diaChiGiaoHang)}</td></tr>` : ''}
      <tr><td>Thanh toán:</td><td>${escapeHtml(pttt)}</td></tr>
    </table>

    <div class="divider"></div>

    <table class="items">
      <thead>
        <tr>
          <th>Tên món</th>
          <th class="col-qty">SL</th>
          <th class="col-price">Đơn giá</th>
          <th class="col-total">T.Tiền</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRowsHtml || '<tr><td colspan="4" class="center">Không có món ăn</td></tr>'}
      </tbody>
    </table>

    <table class="summary">
      <tr><td>Tiền hàng (${items.length} món):</td><td>${formatReceiptVnd(subTotal || selectedInvoice.tongTien)}</td></tr>
      ${giamGia > 0 ? `<tr><td>Giảm giá voucher:</td><td>-${formatReceiptVnd(giamGia)}</td></tr>` : ''}
      <tr><td>Phí vận chuyển:</td><td>${phiShip > 0 ? formatReceiptVnd(phiShip) : 'Miễn phí'}</td></tr>
      <tr class="grand"><td>TỔNG CỘNG:</td><td>${formatReceiptVnd(grandTotal)}</td></tr>
    </table>

    <div class="divider"></div>
    <div class="footer">
      <div><strong>Cảm ơn quý khách đã ủng hộ SnackShop!</strong></div>
      <div>Hẹn gặp lại quý khách lần sau.</div>
    </div>
  </div>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const cleanup = () => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    iframe.contentWindow.onafterprint = cleanup;
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(cleanup, 1000);
    }, 150);
  };

  // Columns definition: ALL CELLS are clickable and point to the sub-form
  const columns = [
    {
      title: 'Số Hóa Đơn',
      dataIndex: 'soHoaDon',
      key: 'soHoaDon',
      width: 140,
      render: (val, record) => {
        const isSelected = selectedInvoice?.maHoaDon === record.maHoaDon;
        return (
          <Space orientation="vertical" size={2}>
            <Tag color="blue" style={{ fontWeight: 700, fontSize: 13, borderRadius: 6, padding: '2px 8px' }}>
              🧾 {val}
            </Tag>
            {isSelected && (
              <Tag color="orange" style={{ fontSize: 11, fontWeight: 700, borderRadius: 4 }}>
                <EyeOutlined /> Đang xem
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Mã Đơn Hàng',
      dataIndex: 'maCodeDonHang',
      key: 'maCodeDonHang',
      width: 125,
      render: (val, record) => (
        <Text strong style={{ color: '#ea580c' }}>
          #{val || record.maDonHang?.slice(0, 8)}
        </Text>
      ),
    },
    {
      title: 'Khách Hàng',
      key: 'khachHang',
      render: (_, record) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1e293b' }}>{record.tenKhachHang || 'Khách vãng lai'}</div>
          {record.sdtKhachHang && <Text type="secondary" style={{ fontSize: 11 }}>{record.sdtKhachHang}</Text>}
        </div>
      ),
    },
    {
      title: 'Ngày Xuất',
      dataIndex: 'ngayXuatHoaDon',
      key: 'ngayXuatHoaDon',
      width: 135,
      render: (val) => (val ? dayjs(val).format('DD/MM/YYYY HH:mm') : '—'),
    },
    {
      title: 'Tổng Tiền',
      dataIndex: 'tongTienThanhToan',
      key: 'tongTienThanhToan',
      align: 'right',
      width: 140,
      render: (val, record) => {
        const total = val || record.tongTien || 0;
        return (
          <Text strong style={{ color: '#c2410c' }}>
            {formatVnd(total)}
          </Text>
        );
      },
    },
    {
      title: 'Người Xuất',
      dataIndex: 'tenNhanVien',
      key: 'tenNhanVien',
      render: (val) => val || <Text type="secondary">Hệ thống</Text>,
    },
  ];

  const itemColumns = [
    { 
      title: 'Tên món ăn vặt', 
      dataIndex: 'tenSanPham', 
      key: 'tenSanPham',
      render: (val, item) => (
        <Space>
          {item.hinhAnhDaiDien && (
            <Image src={item.hinhAnhDaiDien} width={40} height={40} style={{ borderRadius: 6, objectFit: 'cover' }} />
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
      <div style={{ marginBottom: 20 }}>
        <Title level={4} style={{ margin: 0, color: '#431407' }}>🧾 Quản Lý & Tra Cứu Hóa Đơn</Title>
        <Text type="secondary">
          💡 Chọn bất kỳ hóa đơn nào trong danh sách để mở Sub-form chi tiết 2 bảng ngay bên cạnh (không bị che khuất các đơn khác)
        </Text>
      </div>

      <Card bordered={false} style={{ marginBottom: 16, borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
        <Space wrap>
          <Input
            placeholder="Tìm theo số HĐ, mã đơn hàng, tên khách, SĐT..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onPressEnter={handleSearch}
            style={{ width: 340 }}
            allowClear
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch} style={{ background: '#ea580c', borderColor: '#ea580c' }}>
            Tìm kiếm
          </Button>
          {params.search && (
            <Button onClick={handleReset}>
              Xem tất cả
            </Button>
          )}
          {selectedInvoice && (
            <Button onClick={closeDetail} icon={<CloseOutlined />}>
              Đóng xem chi tiết
            </Button>
          )}
        </Space>
      </Card>

      {/* Thiết kế 2 Bảng: Bảng 1 (Danh sách HĐ) & Bảng 2 (Sub-form Chi tiết món ăn) */}
      <Row gutter={[16, 16]}>
        {/* BẢNG 1: DANH SÁCH TẤT CẢ HÓA ĐƠN */}
        <Col xs={24} lg={selectedInvoice ? 11 : 24} style={{ transition: 'all 0.3s ease' }}>
          <Card 
            title={
              <Space>
                <span>📋 Danh sách Hóa đơn</span>
                <Tag color="orange">{data?.totalCount || 0} HĐ</Tag>
              </Space>
            }
            bordered={false} 
            style={{ 
              borderRadius: 12, 
              boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
              maxHeight: selectedInvoice ? 'calc(100vh - 200px)' : undefined,
              overflowY: selectedInvoice ? 'auto' : undefined
            }}
          >
            <Table
              columns={columns}
              dataSource={data?.items || []}
              rowKey="maHoaDon"
              loading={isLoading}
              onRow={(record) => {
                const isSelected = selectedInvoice?.maHoaDon === record.maHoaDon;
                return {
                  onClick: () => showDetail(record),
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
                showTotal: (total) => `Tổng ${total} HĐ`,
                onChange: (page, pageSize) => setParams((p) => ({ ...p, page, pageSize })),
                size: selectedInvoice ? 'small' : 'default'
              }}
              bordered
              locale={{ emptyText: <Empty description="Không có hóa đơn nào" /> }}
            />
          </Card>
        </Col>

        {/* BẢNG 2: SUB-FORM CHI TIẾT HÓA ĐƠN ĐƯỢC CHỌN (Có thanh cuộn dọc độc lập) */}
        {selectedInvoice && (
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
                  <span style={{ fontSize: 20 }}>🧾</span>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 16, color: '#431407' }}>
                      Chi tiết Hóa đơn #{selectedInvoice.soHoaDon || ''}
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Xuất lúc: {selectedInvoice.ngayXuatHoaDon ? dayjs(selectedInvoice.ngayXuatHoaDon).format('DD/MM/YYYY HH:mm:ss') : '—'}
                    </Text>
                  </div>
                </div>
              }
              extra={
                <Space>
                  <Tag color="green" icon={<CheckCircleOutlined />} style={{ fontWeight: 700, padding: '2px 8px' }}>
                    ĐÃ XUẤT
                  </Tag>
                  <Button icon={<PrinterOutlined />} onClick={handlePrintInvoice} disabled={loadingDetail} size="small">
                    In HĐ
                  </Button>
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
                  <div style={{ marginTop: 14, color: '#64748b' }}>Đang tải chi tiết hóa đơn...</div>
                </div>
              ) : (
                <div>
                  {/* Bảng thông tin chứng từ */}
                  <Descriptions 
                    title={<span style={{ color: '#431407', fontWeight: 700, fontSize: 13 }}>📄 Chứng từ bán lẻ</span>} 
                    bordered 
                    size="small" 
                    column={{ xs: 1, sm: 2 }}
                    style={{ marginBottom: 16 }}
                  >
                    <Descriptions.Item label="Số hóa đơn">
                      <Tag color="blue" style={{ fontWeight: 700 }}>{selectedInvoice.soHoaDon}</Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Mã đơn hàng">
                      <strong style={{ color: '#ea580c' }}>#{selectedInvoice.maCodeDonHang || selectedInvoice.maDonHang?.slice(0, 8)}</strong>
                    </Descriptions.Item>
                    <Descriptions.Item label="Khách nhận hàng">
                      <Text strong>{selectedInvoice.tenKhachHang || 'Khách vãng lai'}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Số điện thoại">
                      {selectedInvoice.sdtKhachHang ? (
                        <a href={`tel:${selectedInvoice.sdtKhachHang}`} style={{ color: '#2563eb', fontWeight: 600 }}>
                          📞 {selectedInvoice.sdtKhachHang}
                        </a>
                      ) : '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Người thực hiện">
                      {selectedInvoice.tenNhanVien || 'Hệ thống tự động'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Địa chỉ giao">
                      {selectedInvoice.diaChiGiaoHang || 'Tại quầy / Cửa hàng'}
                    </Descriptions.Item>
                  </Descriptions>

                  {/* BẢNG CON: CHI TIẾT MÓN ĂN VẶT */}
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <Title level={5} style={{ margin: 0, color: '#431407' }}>
                        🍱 Bảng danh sách món ăn ({(selectedInvoice.chiTiets || []).length} món)
                      </Title>
                    </div>
                    <Table
                      columns={itemColumns}
                      dataSource={selectedInvoice.chiTiets || []}
                      rowKey={(item, idx) => item.maChiTietDonHang || idx}
                      pagination={false}
                      size="small"
                      bordered
                    />
                  </div>

                  {/* TỔNG KẾT THANH TOÁN */}
                  <div style={{ background: '#fff7ed', padding: 14, borderRadius: 10, border: '1px solid #fed7aa' }}>
                    {Number(selectedInvoice.tienGiamGia) > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <Text>Tiền giảm giá voucher:</Text>
                        <Text style={{ color: '#16a34a', fontWeight: 'bold' }}>
                          -{formatVnd(selectedInvoice.tienGiamGia)}
                        </Text>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text>Phí vận chuyển:</Text>
                      <Text>
                        {formatVnd(selectedInvoice.phiVanChuyen || 0)}
                      </Text>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #fed7aa', paddingTop: 8, marginTop: 4 }}>
                      <Text strong style={{ fontSize: 14 }}>Tổng tiền thanh toán:</Text>
                      <Text strong style={{ fontSize: 17, color: '#ea580c' }}>
                        {formatVnd(selectedInvoice.tongTienThanhToan || selectedInvoice.tongTien || 0)}
                      </Text>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          </Col>
        )}
      </Row>
    </div>
  );
}
