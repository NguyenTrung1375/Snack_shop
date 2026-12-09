# SnackShop Backend

## Chạy trên Windows với SQL Server

1. Cài .NET 8 SDK và SQL Server 2022. Trong SSMS, kết nối bằng Windows Authentication.
2. Với database mới, tạo database `snack_shop` và chạy bản nhập dữ liệu T-SQL `snack_docs/snack_database_sqlserver.sql` trên database trống. Nếu máy đã có database được nhập từ bản này, dùng lại database hiện tại.
3. Chạy `snack_docs/sqlserver_business_rules.sql` trong SSMS để cài các trigger tồn kho, đơn hàng, voucher, đánh giá và hóa đơn.
4. Từ thư mục `snack_BE`, chạy:

```powershell
dotnet run --project SnackShop.API --launch-profile http
```

Swagger mở tại http://localhost:5000/swagger. Mặc định API dùng Windows Authentication, instance cục bộ `.` và database `snack_shop`. Để dùng instance khác, đặt `ConnectionStrings__Default` trong môi trường của API. Đặt `Jwt__Key` bằng khóa riêng khi triển khai.

5. Trong PowerShell thứ hai, mở thư mục `Snack_WA` và chạy `npm.cmd ci`, sau đó `npm.cmd run dev`. Mở http://localhost:3000.

## Cấu trúc
```
SnackShop.Domain/        → Entities, Enums
SnackShop.Application/   → DTOs, Interfaces, Services, Validators, Mappings
SnackShop.Infrastructure/ → EF Core, Security
SnackShop.API/           → Controllers, Middlewares, Program.cs
```
