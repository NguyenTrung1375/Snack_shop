using SnackShop.Application.Common;
using SnackShop.Domain.Enums;

namespace SnackShop.Application.Services;

internal static class OrderInvoiceFormatting
{
    internal static DateTime ToVnDate(DateTime dt) => dt.Kind switch
    {
        DateTimeKind.Utc => dt.AddHours(7).Date,
        DateTimeKind.Local => dt.ToUniversalTime().AddHours(7).Date,
        _ => dt.Date
    };

    internal static DateTime ToUtcStartOfVnDay(DateTime dt) =>
        DateTime.SpecifyKind(ToVnDate(dt).AddHours(-7), DateTimeKind.Utc);

    internal static DateTime ToUtcExclusiveEndOfVnDay(DateTime dt) =>
        DateTime.SpecifyKind(ToVnDate(dt).AddDays(1).AddHours(-7), DateTimeKind.Utc);

    internal static string FormatStoredUtcToVnString(DateTime dt)
    {
        var vn = dt.Kind == DateTimeKind.Local ? dt.ToUniversalTime().AddHours(7) : dt.AddHours(7);
        return vn.ToString("dd/MM/yyyy HH:mm");
    }

    internal static string FormatPaymentMethodLabel(PhuongThucThanhToan method) => method switch
    {
        PhuongThucThanhToan.Cod => "COD",
        PhuongThucThanhToan.ChuyenKhoan => "Chuyển khoản",
        PhuongThucThanhToan.ViDienTu => "Ví điện tử",
        PhuongThucThanhToan.The => "Thẻ",
        _ => method.ToSnakeCase()
    };
}
