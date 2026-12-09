param(
    [string]$ApiBase = "http://localhost:5000",
    [string]$WebBase = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"
$passed = 0
$failed = 0
$warnings = 0

function Assert-Test {
    param([string]$Name, [scriptblock]$Block)
    try {
        & $Block
        Write-Host "[PASS] $Name" -ForegroundColor Green
        $script:passed++
    } catch {
        Write-Host "[FAIL] $Name -> $($_.Exception.Message)" -ForegroundColor Red
        $script:failed++
    }
}

function Warn-Note {
    param([string]$Message)
    Write-Host "[WARN] $Message" -ForegroundColor Yellow
    $script:warnings++
}

# 1. Web & Proxy Health
Assert-Test "WEB-01: Frontend http://localhost:3000 responds 200" {
    $res = Invoke-WebRequest -Uri $WebBase -UseBasicParsing -TimeoutSec 10
    if ($res.StatusCode -ne 200 -or $res.Content -notmatch "Snack Shop") {
        throw "Unexpected response from $WebBase"
    }
}

Assert-Test "WEB-02: Vite proxy /api/san-pham works" {
    $res = Invoke-RestMethod -Uri "$WebBase/api/san-pham?page=1&pageSize=3" -Method Get -TimeoutSec 10
    if ($res.totalCount -le 0 -or $res.items.Count -eq 0) {
        throw "No products returned through proxy"
    }
}

# 2. Auth & RBAC
$adminToken = $null
$custToken = $null
$mgrToken = $null

Assert-Test "AUTH-01: Admin login succeeds" {
    $res = Invoke-RestMethod -Uri "$ApiBase/api/auth/login" -Method Post -ContentType "application/json" `
        -Body '{"email":"admin@test.vn","matKhau":"123456"}'
    if (-not $res.accessToken) { throw "Missing accessToken" }
    $script:adminToken = $res.accessToken
}

Assert-Test "AUTH-02: Manager login succeeds" {
    $res = Invoke-RestMethod -Uri "$ApiBase/api/auth/login" -Method Post -ContentType "application/json" `
        -Body '{"email":"manager@test.vn","matKhau":"123456"}'
    if (-not $res.accessToken) { throw "Missing accessToken" }
    $script:mgrToken = $res.accessToken
}

Assert-Test "AUTH-03: Customer login succeeds" {
    $res = Invoke-RestMethod -Uri "$ApiBase/api/auth/login" -Method Post -ContentType "application/json" `
        -Body '{"email":"testcust@snackshop.vn","matKhau":"123456"}'
    if (-not $res.accessToken) { throw "Missing accessToken" }
    $script:custToken = $res.accessToken
}

Assert-Test "AUTH-04: Wrong password returns 401" {
    try {
        Invoke-RestMethod -Uri "$ApiBase/api/auth/login" -Method Post -ContentType "application/json" `
            -Body '{"email":"admin@test.vn","matKhau":"wrongpass"}' | Out-Null
        throw "Expected 401 but succeeded"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        if ($code -ne 401 -and $code -ne 400) { throw "Expected 401/400, got $code" }
    }
}

Assert-Test "RBAC-01: Customer cannot access /api/bao-cao (403)" {
    try {
        Invoke-RestMethod -Uri "$ApiBase/api/bao-cao/thu-chi-loi-nhuan-theo-quy?nam=2026" `
            -Headers @{ Authorization = "Bearer $custToken" } | Out-Null
        throw "Expected 403 but succeeded"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        if ($code -ne 403) { throw "Expected 403, got $code" }
    }
}

# 3. Advanced Search (AND / OR + Price comparison)
Assert-Test "SEARCH-01: AND with price (>30000)" {
    $q = [uri]::EscapeDataString("Bánh Tráng AND >30000")
    $res = Invoke-RestMethod -Uri "$ApiBase/api/san-pham?keyword=$q&page=1&pageSize=50"
    if ($res.items.Count -eq 0) { throw "Expected matching products" }
    foreach ($p in $res.items) {
        if ($p.giaBan -le 30000) { throw "Product $($p.tenSanPham) has giaBan=$($p.giaBan) <= 30000" }
    }
}

Assert-Test "SEARCH-02: OR combines two sets (Bánh Tráng OR Khô Gà)" {
    $q1 = [uri]::EscapeDataString("Bánh Tráng")
    $q2 = [uri]::EscapeDataString("Khô Gà")
    $qOr = [uri]::EscapeDataString("Bánh Tráng OR Khô Gà")
    $r1 = (Invoke-RestMethod -Uri "$ApiBase/api/san-pham?keyword=$q1&page=1&pageSize=1").totalCount
    $r2 = (Invoke-RestMethod -Uri "$ApiBase/api/san-pham?keyword=$q2&page=1&pageSize=1").totalCount
    $rOr = (Invoke-RestMethod -Uri "$ApiBase/api/san-pham?keyword=$qOr&page=1&pageSize=1").totalCount
    if ($rOr -lt $r1 -or $rOr -lt $r2) { throw "OR count ($rOr) < individual counts ($r1, $r2)" }
}

Assert-Test "SEARCH-03: Combined AND + OR with price (<40000)" {
    $q = [uri]::EscapeDataString("Bánh Tráng AND >40000 OR Khô Gà AND <60000")
    $res = Invoke-RestMethod -Uri "$ApiBase/api/san-pham?keyword=$q&page=1&pageSize=50"
    if ($res.items.Count -eq 0) { throw "Expected matching products for combined AND/OR" }
}

# 4. Reports (3+ stats, 3 years, quarterly)
$adminHeaders = @{ Authorization = "Bearer $adminToken" }

Assert-Test "REPORT-01: Thu-Chi-LoiNhuan theo quy (2026)" {
    $r = Invoke-RestMethod -Uri "$ApiBase/api/bao-cao/thu-chi-loi-nhuan-theo-quy?nam=2026" -Headers $adminHeaders
    if ($r.rows.Count -ne 3) { throw "Expected 3 rows (Thu, Chi, Loi nhuan), got $($r.rows.Count)" }
    foreach ($row in $r.rows) {
        $sum = [decimal]$row.q1 + [decimal]$row.q2 + [decimal]$row.q3 + [decimal]$row.q4
        if ([decimal]$row.tongCong -ne $sum) { throw "Row $($row.maChiTieu) tongCong != Q1+Q2+Q3+Q4" }
    }
}

Assert-Test "REPORT-02: Top 10 san pham theo quy (2026)" {
    $r = Invoke-RestMethod -Uri "$ApiBase/api/bao-cao/phan-tich-theo-ky?nam=2026&xemTheo=san_pham&kyBaoCao=quy&hienThi=top_10" -Headers $adminHeaders
    if ($r.kyList.Count -ne 4) { throw "Expected 4 quarters" }
    if ($r.items.Count -eq 0 -or $r.items.Count -gt 10) { throw "Expected 1..10 items, got $($r.items.Count)" }
}

Assert-Test "REPORT-03: Doanh thu theo nhan vien & khach hang (2024, 2025, 2026)" {
    $nv = Invoke-RestMethod -Uri "$ApiBase/api/bao-cao/doanh-thu-theo-nhan-vien?danhSachNam=2024&danhSachNam=2025&danhSachNam=2026" -Headers $adminHeaders
    $kh = Invoke-RestMethod -Uri "$ApiBase/api/bao-cao/doanh-thu-theo-khach-hang?danhSachNam=2024&danhSachNam=2025&danhSachNam=2026" -Headers $adminHeaders
    if ($null -eq $nv -or $null -eq $kh) { throw "Null report response" }
}

foreach ($y in 2024, 2025) {
    $r = Invoke-RestMethod -Uri "$ApiBase/api/bao-cao/thu-chi-loi-nhuan-theo-quy?nam=$y" -Headers $adminHeaders
    if ([decimal]$r.rows[0].tongCong -eq 0) {
        Warn-Note "Nam $y chua co du lieu doanh thu (tongThu = 0) trong DB hien tai."
    }
}

# 5. Export Excel & PDF
Assert-Test "EXPORT-01: Export Excel (.xlsx) valid binary" {
    $tmp = [System.IO.Path]::GetTempFileName()
    try {
        Invoke-WebRequest -Uri "$ApiBase/api/bao-cao/xuat-excel?loaiBaoCao=profit-quarter&nam=2026" `
            -Headers $adminHeaders -OutFile $tmp -UseBasicParsing
        $bytes = [System.IO.File]::ReadAllBytes($tmp)
        if ($bytes.Length -lt 1000 -or $bytes[0] -ne 0x50 -or $bytes[1] -ne 0x4B) {
            throw "Invalid XLSX signature (len=$($bytes.Length))"
        }
    } finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
}

Assert-Test "EXPORT-02: Export PDF (.pdf) valid %PDF- binary" {
    $tmp = [System.IO.Path]::GetTempFileName()
    try {
        Invoke-WebRequest -Uri "$ApiBase/api/bao-cao/xuat-pdf?loaiBaoCao=profit-quarter&nam=2026" `
            -Headers $adminHeaders -OutFile $tmp -UseBasicParsing
        $bytes = [System.IO.File]::ReadAllBytes($tmp)
        $sig = [System.Text.Encoding]::ASCII.GetString($bytes[0..4])
        if ($bytes.Length -lt 1024 -or $sig -ne "%PDF-") {
            throw "Invalid PDF signature '$sig' (len=$($bytes.Length))"
        }
    } finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
}

# 6. Excel Import Template & RBAC
foreach ($kind in "products", "employees", "customers") {
    Assert-Test "EXCEL-TPL-${kind}: Download template succeeds for admin" {
        $tmp = [System.IO.Path]::GetTempFileName()
        try {
            Invoke-WebRequest -Uri "$ApiBase/api/nhap-excel/$kind/mau" `
                -Headers $adminHeaders -OutFile $tmp -UseBasicParsing
            $bytes = [System.IO.File]::ReadAllBytes($tmp)
            if ($bytes.Length -lt 500 -or $bytes[0] -ne 0x50 -or $bytes[1] -ne 0x4B) {
                throw "Invalid XLSX template"
            }
        } finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
    }
}

Write-Host ""
Write-Host "=== SUMMARY: $passed PASSED, $failed FAILED, $warnings WARNINGS ===" -ForegroundColor Cyan
if ($failed -gt 0) { exit 1 }
