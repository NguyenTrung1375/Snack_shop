import { useEffect, useState } from 'react';
import { ConfigProvider, App as AntdApp, Spin } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { createQueryClient } from './queryClient';
import { theme } from './theme';
import AppRouter from './router';
import ScrollToTop from '../shared/components/ScrollToTop';
import apiClient from '../shared/api/apiClient';
import { useAuthStore } from '../shared/auth/authStore';

function SessionBootstrap({ children }) {
  const token = useAuthStore((state) => state.token);
  const isHydrating = useAuthStore((state) => state.isHydrating);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);
  const finishHydrating = useAuthStore((state) => state.finishHydrating);

  useEffect(() => {
    if (!token) { finishHydrating(); return; }
    const controller = new AbortController();
    const isCurrent = () => !controller.signal.aborted && useAuthStore.getState().token === token;
    apiClient.get('/auth/me', { signal: controller.signal })
      .then(({ data }) => { if (isCurrent()) setUser(data); })
      .catch(() => { if (isCurrent()) clearSession(); })
      .finally(() => { if (isCurrent()) finishHydrating(); });
    return () => controller.abort();
  }, [token, setUser, clearSession, finishHydrating]);

  if (isHydrating) return <div className="app-loading"><Spin size="large" tip="Đang khởi tạo phiên làm việc..." /></div>;
  return children;
}

function AccountQueries() {
  const [client] = useState(createQueryClient);
  useEffect(() => () => client.clear(), [client]);

  return (
    <QueryClientProvider client={client}>
      <SessionBootstrap>
        <AppRouter />
      </SessionBootstrap>
    </QueryClientProvider>
  );
}

export default function App() {
  const accountId = useAuthStore((state) => state.user?.maNguoiDung);
  return (
    <ConfigProvider locale={viVN} theme={theme}>
      <AntdApp>
        <BrowserRouter>
          <ScrollToTop />
          <AccountQueries key={accountId ?? 'guest'} />
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  );
}
