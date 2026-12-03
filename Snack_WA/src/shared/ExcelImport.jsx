import React, { useRef, useState } from 'react';
import { Button, Modal, Table, Space, message } from 'antd';
import { useQueryClient } from '@tanstack/react-query';
import apiClient from './api/apiClient';
import { downloadBlobFile } from '../features/reports/api';

export default function ExcelImport({ kind }) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const queries = useQueryClient();
  const path = '/nhap-excel/' + kind;
  const label = { customers: 'khách hàng', employees: 'nhân viên', products: 'sản phẩm' }[kind];

  async function readFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    setBusy(true);
    try {
      const { data } = await apiClient.post(path + '/xem-truoc', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setPreview(data);
    } catch (e) { message.error(e.response?.data?.message || 'Không đọc được file Excel.'); }
    finally { setBusy(false); }
  }
  async function confirm() {
    setBusy(true);
    try {
      const { data } = await apiClient.post(path + '/xac-nhan/' + preview.token);
      message.success(`Đã nhập ${data.count} ${label}.`);
      setPreview(null);
      await queries.invalidateQueries();
    } catch (e) { message.error(e.response?.data?.message || 'Nhập thất bại. Vui lòng đọc lại file.'); }
    finally { setBusy(false); }
  }
  async function template() {
    try {
      const res = await apiClient.get(path + '/mau', { responseType: 'blob' });
      downloadBlobFile(res.data, kind + '.xlsx');
    } catch { message.error('Không tải được file mẫu.'); }
  }
  return <Space style={{ marginBottom: 12 }}>
    <Button onClick={template}>Tải Excel mẫu</Button>
    <Button loading={busy} onClick={() => input.current.click()}>Nhập Excel {label}</Button>
    <input hidden type="file" accept=".xlsx" ref={input} onChange={readFile} />
    <Modal open={!!preview} width={900} title={`Xem trước ${preview?.rows.length || 0} ${label}`}
      okText="Xác nhận ghi vào database" cancelText="Hủy" onOk={confirm}
      confirmLoading={busy} okButtonProps={{ disabled: !preview?.token }}
      onCancel={() => !busy && setPreview(null)}>
      <Table size="small" rowKey="dong" dataSource={preview?.rows} scroll={{ x: 'max-content' }}
        columns={[{ title: 'Dòng', dataIndex: 'dong' }, ...(preview?.columns || []).map((name, i) => ({
          title: name, key: name, render: (_, row) => row.values[i]
        })), { title: 'Lỗi', dataIndex: 'errors', render: errors => errors.join(' ') }]} />
    </Modal>
  </Space>;
}
