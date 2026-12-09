USE [snack_shop];
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
GO
CREATE OR ALTER TRIGGER dbo.trg_chi_tiet_don_hang_totals ON dbo.chi_tiet_don_hang
AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    ;WITH movement AS (
        SELECT ma_san_pham, so_luong AS qty FROM inserted
        UNION ALL SELECT ma_san_pham, -so_luong FROM deleted
    ), delta AS (
        SELECT ma_san_pham, SUM(qty) AS qty FROM movement GROUP BY ma_san_pham
    )
    UPDATE sp SET so_luong_ton = sp.so_luong_ton - delta.qty
    FROM dbo.san_pham sp JOIN delta ON delta.ma_san_pham = sp.ma_san_pham;

    UPDATE parent SET tien_hang = COALESCE((
        SELECT SUM(line.thanh_tien) FROM dbo.chi_tiet_don_hang line WHERE line.ma_don_hang = parent.ma_don_hang
    ), 0)
    FROM dbo.don_hang parent
    WHERE parent.ma_don_hang IN (SELECT ma_don_hang FROM inserted UNION SELECT ma_don_hang FROM deleted);
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_chi_tiet_nhap_hang_totals ON dbo.chi_tiet_nhap_hang
AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    ;WITH movement AS (
        SELECT ma_san_pham, so_luong AS qty FROM inserted
        UNION ALL SELECT ma_san_pham, -so_luong FROM deleted
    ), delta AS (
        SELECT ma_san_pham, SUM(qty) AS qty FROM movement GROUP BY ma_san_pham
    )
    UPDATE sp SET so_luong_ton = sp.so_luong_ton + delta.qty
    FROM dbo.san_pham sp JOIN delta ON delta.ma_san_pham = sp.ma_san_pham;

    UPDATE parent SET tong_tien = COALESCE((
        SELECT SUM(line.thanh_tien) FROM dbo.chi_tiet_nhap_hang line WHERE line.ma_don_nhap = parent.ma_don_nhap
    ), 0)
    FROM dbo.don_nhap_hang parent
    WHERE parent.ma_don_nhap IN (SELECT ma_don_nhap FROM inserted UNION SELECT ma_don_nhap FROM deleted);
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_don_hang_events ON dbo.don_hang
AFTER INSERT, UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(trang_thai_don_hang) RETURN;
    IF EXISTS (SELECT 1 FROM deleted d JOIN inserted i ON i.ma_don_hang=d.ma_don_hang
               WHERE d.trang_thai_don_hang='da_huy' AND i.trang_thai_don_hang<>'da_huy')
        THROW 51001, N'Đơn đã hủy không thể khôi phục.', 1;

    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.chuong_trinh_khuyen_mai km ON km.ma_ctkm=i.ma_ctkm
               WHERE NOT EXISTS (SELECT 1 FROM deleted d WHERE d.ma_don_hang=i.ma_don_hang)
               AND i.ngay_tao NOT BETWEEN km.ngay_bat_dau AND km.ngay_ket_thuc)
        THROW 51002, N'Khuyến mãi đã hết hạn.', 1;

    ;WITH voucher_changes AS (
        SELECT i.ma_ctkm, CASE WHEN d.ma_don_hang IS NULL THEN 1 ELSE -1 END AS qty
        FROM inserted i LEFT JOIN deleted d ON d.ma_don_hang=i.ma_don_hang
        WHERE i.ma_ctkm IS NOT NULL AND (d.ma_don_hang IS NULL OR
            (i.trang_thai_don_hang='da_huy' AND d.trang_thai_don_hang<>'da_huy'))
    ), totals AS (SELECT ma_ctkm, SUM(qty) AS qty FROM voucher_changes GROUP BY ma_ctkm)
    UPDATE v SET so_luot_da_dung = CASE WHEN v.so_luot_da_dung+t.qty<0 THEN 0 ELSE v.so_luot_da_dung+t.qty END
    FROM dbo.khuyen_mai_theo_voucher v JOIN totals t ON t.ma_ctkm=v.ma_ctkm;

    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.khuyen_mai_theo_voucher v ON v.ma_ctkm=i.ma_ctkm
               WHERE NOT EXISTS (SELECT 1 FROM deleted d WHERE d.ma_don_hang=i.ma_don_hang)
               AND (v.so_luot_da_dung>v.gioi_han_su_dung OR v.gioi_han_moi_khach<(
                   SELECT COUNT(*) FROM dbo.don_hang o WHERE o.ma_khach_hang=i.ma_khach_hang
                   AND o.ma_ctkm=i.ma_ctkm AND o.trang_thai_don_hang<>'da_huy')))
        THROW 51003, N'Voucher đã hết lượt sử dụng.', 1;

    ;WITH returns AS (
        SELECT ct.ma_san_pham, SUM(ct.so_luong) AS qty
        FROM inserted i JOIN deleted d ON d.ma_don_hang=i.ma_don_hang
        JOIN dbo.chi_tiet_don_hang ct ON ct.ma_don_hang=i.ma_don_hang
        WHERE i.trang_thai_don_hang='da_huy' AND d.trang_thai_don_hang<>'da_huy'
        GROUP BY ct.ma_san_pham
    )
    UPDATE sp SET so_luong_ton=sp.so_luong_ton+r.qty
    FROM dbo.san_pham sp JOIN returns r ON r.ma_san_pham=sp.ma_san_pham;

    DECLARE @events TABLE (id nvarchar(36), customer nvarchar(36), code nvarchar(30),
        status nvarchar(32), label nvarchar(50), is_new bit);
    INSERT @events
    SELECT i.ma_don_hang,i.ma_khach_hang,i.ma_code,i.trang_thai_don_hang,
        CASE i.trang_thai_don_hang WHEN 'da_xac_nhan' THEN N'Đã xác nhận' WHEN 'dang_giao' THEN N'Đang giao hàng'
        WHEN 'da_giao' THEN N'Đã giao hàng' WHEN 'da_huy' THEN N'Đã hủy' ELSE N'Chờ xác nhận' END,
        CASE WHEN d.ma_don_hang IS NULL THEN 1 ELSE 0 END
    FROM inserted i LEFT JOIN deleted d ON d.ma_don_hang=i.ma_don_hang
    WHERE d.ma_don_hang IS NULL OR i.trang_thai_don_hang<>d.trang_thai_don_hang;

    INSERT dbo.lich_su_don_hang(ma_lich_su,ma_don_hang,nguoi_thuc_hien,trang_thai,ghi_chu,ngay_tao)
    SELECT NEWID(),id,CONVERT(nvarchar(36),SESSION_CONTEXT(N'nguoi_thuc_hien')),status,
        CASE WHEN is_new=1 THEN N'Tạo đơn hàng' ELSE CONCAT(N'Chuyển sang trạng thái: ',label) END,SYSUTCDATETIME() FROM @events;
    INSERT dbo.thong_bao(ma_thong_bao,ma_nguoi_dung,tieu_de,noi_dung,ngay_tao)
    SELECT NEWID(),customer,CASE WHEN is_new=1 THEN N'Đặt hàng thành công' ELSE N'Cập nhật đơn hàng' END,
        CONCAT(N'Đơn hàng ',code,N': ',label),SYSUTCDATETIME() FROM @events;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_hoa_don_insert ON dbo.hoa_don AFTER INSERT AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.don_hang d ON d.ma_don_hang=i.ma_don_hang WHERE d.trang_thai_don_hang='da_huy')
        THROW 51004, N'Không thể xuất hóa đơn cho đơn đã hủy.', 1;
    UPDATE h SET tong_tien=d.tong_tien_thanh_toan
    FROM dbo.hoa_don h JOIN inserted i ON i.ma_hoa_don=h.ma_hoa_don JOIN dbo.don_hang d ON d.ma_don_hang=i.ma_don_hang;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_danh_gia_insert ON dbo.danh_gia_san_pham AFTER INSERT AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.chi_tiet_don_hang ct ON ct.ma_chi_tiet_don_hang=i.ma_chi_tiet_don_hang
        JOIN dbo.don_hang d ON d.ma_don_hang=ct.ma_don_hang WHERE ct.ma_san_pham<>i.ma_san_pham
        OR d.ma_khach_hang<>i.ma_khach_hang OR d.trang_thai_don_hang<>'da_giao')
        THROW 51005, N'Đánh giá phải khớp với sản phẩm và khách hàng của đơn đã giao.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_nguoi_dung_updated ON dbo.nguoi_dung AFTER UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF UPDATE(ngay_cap_nhat) RETURN;
    UPDATE u SET ngay_cap_nhat=SYSUTCDATETIME() FROM dbo.nguoi_dung u JOIN inserted i ON i.ma_nguoi_dung=u.ma_nguoi_dung;
END;
GO
COMMIT;
GO
