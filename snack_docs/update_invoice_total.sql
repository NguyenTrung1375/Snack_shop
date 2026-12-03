-- Chạy khi tạm dừng xuất hóa đơn. Chỉ áp dụng cho hóa đơn mới.
DROP TRIGGER IF EXISTS trg_hoa_don_bi;
DELIMITER $$
CREATE TRIGGER trg_hoa_don_bi BEFORE INSERT ON hoa_don FOR EACH ROW
BEGIN
    DECLARE order_status VARCHAR(20);
    DECLARE payable DECIMAL(15,2);
    SELECT trang_thai_don_hang, tong_tien_thanh_toan INTO order_status, payable
    FROM don_hang WHERE ma_don_hang = NEW.ma_don_hang;
    IF order_status = 'da_huy' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Không thể xuất hóa đơn cho đơn hàng đã hủy';
    END IF;
    SET NEW.tong_tien = payable;
END$$
DELIMITER ;
