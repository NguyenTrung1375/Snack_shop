using System.ComponentModel.DataAnnotations;
using System.IO.Compression;
using ClosedXML.Excel;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using SnackShop.Application.Common;
using SnackShop.Application.DTOs.NguoiDung;
using SnackShop.Application.DTOs.SanPham;
using SnackShop.Application.Interfaces;

namespace SnackShop.Application.Services;

public class ExcelImportService(IAppDbContext db, INguoiDungService users, ISanPhamService products,
    IMemoryCache cache, ICurrentUser actor)
{
    private sealed class Batch(List<object> rows)
    {
        public Guid Id { get; } = Guid.NewGuid();
        public List<object> Rows { get; } = rows;
        public int Claimed;
    }

    public static string[] Columns(string kind) => kind switch
    {
        "products" => ["TenSanPham", "MaLoaiSanPham", "GiaBan"],
        "employees" => ["HoLot", "Ten", "Email", "MatKhau", "MucLuong"],
        "customers" => ["HoLot", "Ten", "Email", "MatKhau"],
        _ => throw new AppException("Loại danh sách không hợp lệ.", 400)
    };

    private string CacheKey(string kind) => $"excel:{actor.Id}:{kind}";

    public async Task<object> PreviewAsync(string kind, Stream stream, CancellationToken ct)
    {
        var columns = Columns(kind);
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Read, true))
        {
            if (zip.Entries.Sum(entry => entry.Length) > 32_000_000)
                throw new AppException("Nội dung Excel quá lớn.", 400);
        }
        stream.Position = 0;
        using var workbook = new XLWorkbook(stream);
        var sheet = workbook.Worksheets.First();
        for (var i = 0; i < columns.Length; i++)
            if (!string.Equals(sheet.Cell(1, i + 1).GetString().Trim(), columns[i], StringComparison.OrdinalIgnoreCase))
                throw new AppException("Tiêu đề cột phải theo thứ tự: " + string.Join(", ", columns), 400);

        var lastRow = sheet.LastRowUsed()?.RowNumber() ?? 0;
        if (lastRow < 2 || lastRow > 501) throw new AppException("File cần chứa từ 1 đến 500 dòng dữ liệu.", 400);
        var rows = new List<object>();
        var view = new List<object>();
        var valid = true;
        var emails = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var index = 2; index <= lastRow; index++)
        {
            ct.ThrowIfCancellationRequested();
            var row = sheet.Row(index);
            if (row.IsEmpty()) continue;
            string Cell(int n) => row.Cell(n).GetString().Trim();
            var issues = new List<ValidationResult>();
            object dto;
            if (kind == "products")
            {
                if (!Guid.TryParse(Cell(2), out var category) ||
                    !await db.LoaiSanPhams.AnyAsync(c => c.MaLoaiSanPham == category, ct))
                    issues.Add(new ValidationResult("Mã loại sản phẩm không tồn tại."));
                if (!row.Cell(3).TryGetValue<decimal>(out var price))
                    issues.Add(new ValidationResult("Giá bán phải là số."));
                dto = new CreateSanPhamRequest { TenSanPham = Cell(1), MaLoaiSanPham = category, GiaBan = price };
            }
            else
            {
                var email = Cell(3).ToLowerInvariant();
                if (!emails.Add(email) || await db.NguoiDungs.AnyAsync(u => u.Email == email, ct))
                    issues.Add(new ValidationResult("Email trùng."));
                decimal salary = 0;
                if (kind == "employees" && !row.Cell(5).TryGetValue<decimal>(out salary))
                    issues.Add(new ValidationResult("Mức lương phải là số."));
                dto = kind == "employees"
                    ? new CreateNhanVienRequest { HoLot = Cell(1), Ten = Cell(2), Email = email, MatKhau = Cell(4), MucLuong = salary }
                    : new CreateNguoiDungRequest { HoLot = Cell(1), Ten = Cell(2), Email = email, MatKhau = Cell(4), VaiTro = "khach_hang" };
                if (string.IsNullOrEmpty(Cell(2))) issues.Add(new ValidationResult("Thiếu tên."));
            }
            Validator.TryValidateObject(dto, new ValidationContext(dto), issues, true);
            valid &= issues.Count == 0;
            rows.Add(dto);
            view.Add(new { dong = index, values = columns.Select((name, i) => name == "MatKhau" ? "••••••" : Cell(i + 1)).ToArray(),
                errors = issues.Select(issue => issue.ErrorMessage).ToArray() });
        }
        var batch = new Batch(rows);
        if (valid && rows.Count > 0) cache.Set(CacheKey(kind), batch, TimeSpan.FromMinutes(10));
        return new { token = valid && rows.Count > 0 ? batch.Id : (Guid?)null, columns, rows = view };
    }

    public async Task<int> ConfirmAsync(string kind, Guid token, CancellationToken ct)
    {
        if (!cache.TryGetValue<Batch>(CacheKey(kind), out var batch) || batch == null ||
            batch.Id != token || Interlocked.Exchange(ref batch.Claimed, 1) != 0)
            throw new AppException("Bản xem trước đã hết hạn hoặc đã được xử lý. Vui lòng đọc lại file.", 409);
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        foreach (var row in batch.Rows)
        {
            switch (row)
            {
                case CreateSanPhamRequest p: await products.CreateAsync(p, ct); break;
                case CreateNhanVienRequest e: await users.CreateNhanVienAsync(e, ct); break;
                case CreateNguoiDungRequest c: await users.CreateNguoiDungAsync(c, ct); break;
            }
        }
        await tx.CommitAsync(ct);
        return batch.Rows.Count;
    }
}
