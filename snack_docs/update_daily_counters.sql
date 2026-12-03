CREATE TABLE IF NOT EXISTS bo_dem_ma (
    tien_to VARCHAR(10) NOT NULL PRIMARY KEY,
    so_cuoi BIGINT NOT NULL
) ENGINE=InnoDB;

INSERT INTO bo_dem_ma (tien_to, so_cuoi)
SELECT LEFT(ma_code, 10), MAX(CAST(SUBSTRING(ma_code, 11) AS UNSIGNED))
FROM don_hang
WHERE ma_code REGEXP '^DH[0-9]{8}[0-9]{3,}$'
GROUP BY LEFT(ma_code, 10)
ON DUPLICATE KEY UPDATE so_cuoi = GREATEST(so_cuoi, VALUES(so_cuoi));

INSERT INTO bo_dem_ma (tien_to, so_cuoi)
SELECT LEFT(so_hoa_don, 10), MAX(CAST(SUBSTRING(so_hoa_don, 11) AS UNSIGNED))
FROM hoa_don
WHERE so_hoa_don REGEXP '^HD[0-9]{8}[0-9]{3,}$'
GROUP BY LEFT(so_hoa_don, 10)
ON DUPLICATE KEY UPDATE so_cuoi = GREATEST(so_cuoi, VALUES(so_cuoi));
