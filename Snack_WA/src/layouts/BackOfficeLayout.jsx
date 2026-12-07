import React, { useEffect, useState } from 'react';
import { 
  AppstoreOutlined, 
  BarChartOutlined, 
  FileTextOutlined, 
  InboxOutlined, 
  ShoppingOutlined, 
  TagOutlined, 
  TruckOutlined, 
  TeamOutlined,
  ShopOutlined,
  LogoutOutlined,
  UserOutlined,
  AlertOutlined,
  BellOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  CloseOutlined
} from '@ant-design/icons';
import { Layout, Menu, Typography, Space, Button, Tag, Dropdown, Tooltip, Drawer, Grid } from 'antd';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../shared/auth/authStore';
import { ROLES, roleLabels } from '../shared/constants/roles';
import SessionTimerWidget from '../shared/components/SessionTimerWidget';

const { Sider, Content, Header } = Layout;

export default function BackOfficeLayout() {
  const location = useLocation(); 
  const navigate = useNavigate();
  const { user, clearSession } = useAuthStore();
  const role = user?.vaiTro || user?.role; 
  const isManager = role === ROLES.QUAN_LY;
  const screens = Grid.useBreakpoint();
  const isDrawerNav =
    screens.lg === undefined
      ? typeof window !== 'undefined' && window.innerWidth < 992
      : !screens.lg;
  const isCompactPhone =
    screens.sm === undefined
      ? typeof window !== 'undefined' && window.innerWidth < 576
      : !screens.sm;

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const activeMenuKey = location.pathname.startsWith('/van-hanh/don-hang')
    ? '/van-hanh/don-hang'
    : location.pathname;

  const handleLogout = () => {
    clearSession();
    navigate('/');
  };

  const userMenu = {
    items: [
      { key: 'profile', icon: <UserOutlined />, label: 'Hồ sơ cá nhân', onClick: () => navigate('/tai-khoan') },
      { key: 'notifications', icon: <BellOutlined />, label: 'Thông báo', onClick: () => navigate('/thong-bao') },
      { key: 'shop', icon: <ShopOutlined />, label: 'Về cửa hàng chính', onClick: () => navigate('/') },
      { type: 'divider' },
      { key: 'logout', icon: <LogoutOutlined />, label: 'Đăng xuất', danger: true, onClick: handleLogout }
    ]
  };

  const items = [
    { 
      key: '/van-hanh/don-hang', 
      icon: <ShoppingOutlined />, 
      label: <Link to="/van-hanh/don-hang">Quản lý Đơn hàng</Link> 
    }, 
    { 
      key: '/van-hanh/hoa-don', 
      icon: <FileTextOutlined />, 
      label: <Link to="/van-hanh/hoa-don">Tra cứu Hóa đơn</Link> 
    }, 
    ...(isManager ? [
      { type: 'divider', style: { borderColor: 'rgba(254, 215, 170, 0.15)' } }, 
      { 
        key: '/van-hanh/san-pham', 
        icon: <AppstoreOutlined />, 
        label: <Link to="/van-hanh/san-pham">Sản phẩm</Link> 
      }, 
      { 
        key: '/van-hanh/loai-san-pham', 
        icon: <TagOutlined />, 
        label: <Link to="/van-hanh/loai-san-pham">Loại sản phẩm</Link> 
      }, 
      { 
        key: '/van-hanh/khuyen-mai', 
        icon: <TagOutlined />, 
        label: <Link to="/van-hanh/khuyen-mai">Khuyến mãi & Voucher</Link> 
      }, 
      { 
        key: '/van-hanh/nha-cung-cap', 
        icon: <TruckOutlined />, 
        label: <Link to="/van-hanh/nha-cung-cap">Nhà cung cấp</Link> 
      }, 
      { 
        key: '/van-hanh/nhap-hang', 
        icon: <InboxOutlined />, 
        label: <Link to="/van-hanh/nhap-hang">Đơn nhập hàng</Link> 
      }, 
      { 
        key: '/van-hanh/ton-kho', 
        icon: <AlertOutlined />, 
        label: <Link to="/van-hanh/ton-kho">Cảnh báo Tồn kho</Link> 
      }, 
      { 
        key: '/van-hanh/bao-cao', 
        icon: <BarChartOutlined />, 
        label: <Link to="/van-hanh/bao-cao">Báo cáo Thống kê</Link> 
      },
      { 
        key: '/van-hanh/nhan-vien', 
        icon: <TeamOutlined />, 
        label: <Link to="/van-hanh/nhan-vien">Quản lý Nhân viên</Link> 
      }
    ] : [])
  ];

  return (
    <Layout className="office-layout" style={{ minHeight: '100vh' }}>
      {!isDrawerNav && (
        <Sider 
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          trigger={null}
          width={240}
          collapsedWidth={80}
          style={{ 
            background: 'linear-gradient(180deg, #2b1308 0%, #1c0b04 100%)',
            borderRight: '1px solid #431407',
            transition: 'all 0.25s ease'
          }}
        >
          <div 
            className="office-brand-header"
            style={{
              padding: collapsed ? '16px 8px' : '16px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              transition: 'all 0.25s ease'
            }}
          >
            <img src="/logo.png" alt="Logo" className="office-brand-logo" />
            {!collapsed && (
              <div className="office-brand-text">
                <span className="office-brand-name">
                  Snack<span style={{ color: '#4ade80' }}>Shop</span>
                </span>
                <span className="office-brand-role">
                  {isManager ? 'Khu Vực Quản Lý' : 'Khu Vực Nhân Viên'}
                </span>
              </div>
            )}
          </div>
          <Menu 
            theme="dark" 
            mode="inline" 
            selectedKeys={[activeMenuKey]} 
            items={items}
            style={{ 
              background: 'transparent',
              paddingTop: 8,
              fontWeight: 500
            }} 
          />
        </Sider>
      )}

      {isDrawerNav && (
        <Drawer
          placement="left"
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          width={260}
          closable={false}
          styles={{
            body: {
              padding: 0,
              background: 'linear-gradient(180deg, #2b1308 0%, #1c0b04 100%)',
              display: 'flex',
              flexDirection: 'column',
            },
          }}
        >
          <div
            className="office-brand-header"
            style={{
              padding: '14px 16px',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <img src="/logo.png" alt="Logo" className="office-brand-logo" />
              <div className="office-brand-text">
                <span className="office-brand-name">
                  Snack<span style={{ color: '#4ade80' }}>Shop</span>
                </span>
                <span className="office-brand-role">
                  {isManager ? 'Khu Vực Quản Lý' : 'Khu Vực Nhân Viên'}
                </span>
              </div>
            </div>
            <Button
              type="text"
              icon={<CloseOutlined style={{ color: '#fed7aa' }} />}
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu điều hướng"
            />
          </div>
          {isCompactPhone && (
            <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(254, 215, 170, 0.12)' }}>
              <SessionTimerWidget />
            </div>
          )}
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[activeMenuKey]}
            items={items}
            onClick={() => setMobileMenuOpen(false)}
            style={{
              background: 'transparent',
              paddingTop: 8,
              fontWeight: 500,
              flex: 1,
            }}
          />
        </Drawer>
      )}

      <Layout style={{ background: '#fffaf5', minWidth: 0, flex: 1 }}>
        <Header
          className="office-header"
          style={{
            padding: isCompactPhone ? '0 12px' : '0 20px',
            height: isCompactPhone ? 56 : 64,
            lineHeight: isCompactPhone ? '56px' : '64px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompactPhone ? 8 : 12, minWidth: 0, flex: 1 }}>
            <Tooltip
              title={
                isDrawerNav
                  ? 'Mở menu điều hướng'
                  : collapsed
                    ? 'Mở rộng thanh menu'
                    : 'Thu gọn thanh menu để xem bảng to hơn'
              }
            >
              <Button
                type="text"
                aria-label={isDrawerNav ? 'Mở menu điều hướng' : 'Thu gọn hoặc mở rộng menu'}
                icon={
                  isDrawerNav ? (
                    <MenuUnfoldOutlined style={{ fontSize: 18, color: '#ea580c' }} />
                  ) : collapsed ? (
                    <MenuUnfoldOutlined style={{ fontSize: 18, color: '#ea580c' }} />
                  ) : (
                    <MenuFoldOutlined style={{ fontSize: 18, color: '#ea580c' }} />
                  )
                }
                onClick={() => {
                  if (isDrawerNav) setMobileMenuOpen(true);
                  else setCollapsed(!collapsed);
                }}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 8,
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              />
            </Tooltip>
            <Typography.Title
              level={4}
              style={{
                margin: 0,
                color: '#431407',
                fontSize: isCompactPhone ? 15 : 18,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                minWidth: 0,
              }}
            >
              {isCompactPhone
                ? isManager
                  ? 'Điều hành SnackShop'
                  : 'Bàn làm việc NV'
                : isManager
                  ? 'Trung Tâm Điều Hành Cửa Hàng'
                  : 'Bàn Làm Việc Nhân Viên'}
            </Typography.Title>
            {!isCompactPhone && (
              <Tag color={isManager ? 'gold' : 'green'} style={{ fontWeight: 700, borderRadius: 12, flexShrink: 0 }}>
                {roleLabels[role] || role}
              </Tag>
            )}
          </div>

          <Space size={isCompactPhone ? 6 : 'middle'} style={{ flexShrink: 0 }}>
            {!isCompactPhone && <SessionTimerWidget />}

            <Link to="/">
              <Button 
                type="default" 
                icon={<ShopOutlined style={{ color: '#ea580c' }} />}
                aria-label="Về cửa hàng"
                style={{ borderRadius: 8, borderColor: '#fed7aa', fontWeight: 600 }}
              >
                {!isCompactPhone && 'Về cửa hàng'}
              </Button>
            </Link>

            <Dropdown menu={userMenu} placement="bottomRight">
              <Button 
                type="text" 
                icon={<UserOutlined style={{ color: '#ea580c' }} />}
                aria-label="Tài khoản"
                style={{ fontWeight: 600 }}
              >
                {!isCompactPhone && (user?.hoTen || user?.ten || user?.email?.split('@')[0])}
              </Button>
            </Dropdown>
          </Space>
        </Header>

        <Content className="office-content" style={{ minWidth: 0 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
