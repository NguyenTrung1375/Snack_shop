import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { colors, spacing, borderRadius } from '../constants/theme';
import { getMyOrders, cancelOrder } from '../api/orders';
import { useAuthStore } from '../store/authStore';
import { formatVnd, getOrderStatusInfo } from '../utils/formatters';

const STATUS_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'cho_xac_nhan', label: 'Chờ xác nhận' },
  { key: 'da_xac_nhan', label: 'Đã xác nhận' },
  { key: 'dang_giao', label: 'Đang giao' },
  { key: 'da_giao', label: 'Đã giao' },
  { key: 'da_huy', label: 'Đã hủy' },
];

const CANCEL_REASONS = [
  'Tôi muốn thay đổi món ăn',
  'Tôi muốn đổi địa chỉ nhận hàng',
  'Thời gian giao hàng không phù hợp',
  'Tìm thấy giá rẻ hơn ở nơi khác',
  'Khác',
];

export default function OrderHistoryScreen({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [currentTab, setCurrentTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const { token } = useAuthStore();

  const fetchOrders = useCallback(async () => {
    if (!token) {
      setOrders([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setLoading(true);
      const res = await getMyOrders({
        pageSize: 50,
        trangThai: currentTab === 'all' ? undefined : currentTab,
      });
      const items = res?.items || (Array.isArray(res) ? res : []);
      setOrders(items);
    } catch (err) {
      console.warn('Lỗi tải danh sách đơn hàng:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, currentTab]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const handleOpenCancel = (order) => {
    setCancelOrderTarget(order);
    setCancelReason(CANCEL_REASONS[0]);
    setCustomReason('');
  };

  const handleConfirmCancel = async () => {
    if (!cancelOrderTarget) return;
    const finalReason =
      cancelReason === 'Khác' ? customReason.trim() || 'Lý do khác' : cancelReason;
    try {
      setCancelling(true);
      await cancelOrder(cancelOrderTarget.maDonHang, finalReason);
      Alert.alert('Thành công', `Đã hủy đơn hàng #${cancelOrderTarget.maCode || ''} thành công!`);
      setCancelOrderTarget(null);
      fetchOrders();
    } catch (err) {
      Alert.alert('Lỗi', err.response?.data?.message || 'Không thể hủy đơn hàng này');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={{ fontSize: 18 }}>⬅️</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Lịch sử đơn hàng của tôi</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Status Filter Tabs */}
      <View style={{ marginBottom: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8 }}
        >
          {STATUS_TABS.map((t) => {
            const active = currentTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.filterTab, active && styles.filterTabActive]}
                onPress={() => setCurrentTab(t.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ paddingHorizontal: spacing.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading && orders.length === 0 ? (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ marginTop: 12, color: colors.textSecondary }}>Đang tải danh sách đơn hàng...</Text>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 56, marginBottom: 12 }}>📦</Text>
            <Text style={styles.emptyTitle}>Chưa có đơn hàng nào</Text>
            <Text style={styles.emptySub}>
              Bạn chưa đặt đơn hàng nào tại SnackShop. Hãy chọn ngay vài món ăn vặt thơm ngon nhé!
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
            >
              <Text style={styles.primaryBtnText}>Đặt món ngay ➔</Text>
            </TouchableOpacity>
          </View>
        ) : (
          orders.map((item) => {
            const badge = getOrderStatusInfo(item.trangThaiDonHang);
            const isPaid = item.trangThaiThanhToan === 'da_thanh_toan';
            const canCancel = item.trangThaiDonHang === 'cho_xac_nhan';
            const dateStr = item.ngayTao ? new Date(item.ngayTao).toLocaleDateString('vi-VN') : '';
            return (
              <TouchableOpacity
                key={item.maDonHang}
                style={styles.orderCard}
                onPress={() =>
                  navigation.navigate('OrderTracking', {
                    orderId: item.maDonHang,
                    orderCode: item.maCode,
                  })
                }
                activeOpacity={0.7}
              >
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.orderCode}>#{item.maCode}</Text>
                    <Text style={styles.orderDate}>{dateStr}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.badgeText, { color: badge.color }]}>{badge.label}</Text>
                    </View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: isPaid ? '#15803d' : '#c2410c' }}>
                      {isPaid ? '✓ Đã thanh toán' : 'Chưa thanh toán'}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <Text style={styles.itemSummary}>
                    {item.chiTiets?.length ? `${item.chiTiets.length} món ăn vặt` : 'Đơn hàng ăn vặt'}
                  </Text>
                  <Text style={styles.orderTotal}>{formatVnd(item.tongTienThanhToan)}</Text>
                </View>

                <View style={styles.cardFooter}>
                  {item.trangThaiDonHang === 'da_giao' ? (
                    <TouchableOpacity
                      style={styles.reviewBtn}
                      onPress={() =>
                        navigation.navigate('OrderTracking', {
                          orderId: item.maDonHang,
                          orderCode: item.maCode,
                          autoReview: true,
                        })
                      }
                      activeOpacity={0.8}
                    >
                      <Text style={styles.reviewBtnText}>⭐ Đánh giá món</Text>
                    </TouchableOpacity>
                  ) : canCancel ? (
                    <TouchableOpacity
                      style={styles.cancelBtnSmall}
                      onPress={() => handleOpenCancel(item)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.cancelBtnSmallText}>✕ Hủy đơn</Text>
                    </TouchableOpacity>
                  ) : (
                    <View />
                  )}
                  <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>
                    Xem chi tiết tiến trình ➔
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Cancel Reason Modal */}
      <Modal
        visible={Boolean(cancelOrderTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelOrderTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Xác nhận hủy đơn #{cancelOrderTarget?.maCode || ''}
            </Text>
            <Text style={styles.modalSub}>Vui lòng chọn lý do hủy đơn:</Text>
            {CANCEL_REASONS.map((reason) => (
              <TouchableOpacity
                key={reason}
                style={styles.reasonRow}
                onPress={() => setCancelReason(reason)}
              >
                <Text style={{ fontSize: 16, marginRight: 8 }}>
                  {cancelReason === reason ? '🔘' : '⚪'}
                </Text>
                <Text style={{ fontSize: 13, color: colors.text, flex: 1 }}>
                  {reason === 'Khác' ? 'Lý do khác...' : reason}
                </Text>
              </TouchableOpacity>
            ))}
            {cancelReason === 'Khác' && (
              <TextInput
                style={styles.reasonInput}
                placeholder="Nhập lý do hủy của bạn..."
                value={customReason}
                onChangeText={setCustomReason}
                multiline
              />
            )}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#f1f5f9' }]}
                onPress={() => setCancelOrderTarget(null)}
                disabled={cancelling}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#dc2626' }]}
                onPress={handleConfirmCancel}
                disabled={cancelling}
              >
                {cancelling ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Xác nhận hủy</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 50,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  orderCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  orderCode: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  orderDate: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderLight,
  },
  itemSummary: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#f59e0b',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
  },
  reviewBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#b45309',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 36,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginTop: 30,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  filterTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  filterTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterTabTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  cancelBtnSmall: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
  },
  cancelBtnSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#dc2626',
    marginBottom: 6,
  },
  modalSub: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 10,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: 10,
    minHeight: 68,
    marginTop: 8,
    textAlignVertical: 'top',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
});

