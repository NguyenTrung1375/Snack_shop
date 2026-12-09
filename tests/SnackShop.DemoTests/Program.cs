using System.Text.Json;
using System.Text.RegularExpressions;
using AutoMapper;
using ClosedXML.Excel;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using SnackShop.Application.Common;
using SnackShop.Application.Interfaces;
using SnackShop.Application.Mappings;
using SnackShop.Application.Services;
using SnackShop.Infrastructure.Persistence;
using SnackShop.Infrastructure.Security;

var docs = Path.GetFullPath("snack_docs");
var scripts = new[] { "snack_database_sqlserver.sql", "sqlserver_business_rules.sql" }
    .Select(file => File.ReadAllText(Path.Combine(docs, file))).ToArray();
var database = "SnackShop_QA_" + Guid.NewGuid().ToString("N");
var connection = new SqlConnectionStringBuilder {
    DataSource = ".", InitialCatalog = "master", IntegratedSecurity = true,
    TrustServerCertificate = true, Pooling = false
};
await using var master = new SqlConnection(connection.ConnectionString);
await master.OpenAsync();
async Task Execute(SqlConnection conn, string sql)
{
    using var cmd = new SqlCommand(sql, conn) { CommandTimeout = 120 };
    await cmd.ExecuteNonQueryAsync();
}
await Execute(master, $"CREATE DATABASE [{database}]");
try
{
    connection.InitialCatalog = database;
    await using var setup = new SqlConnection(connection.ConnectionString);
    await setup.OpenAsync();
    foreach (var script in scripts)
    {
        if (!script.StartsWith("USE [snack_shop];", StringComparison.Ordinal))
            throw new InvalidDataException("Sai file SQL đầu vào.");
        foreach (var batch in Regex.Split(script["USE [snack_shop];".Length..], @"(?im)^GO\s*$"))
            if (!string.IsNullOrWhiteSpace(batch)) await Execute(setup, batch);
    }
    var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connection.ConnectionString).Options;
    async Task Test(string name, Func<AppDbContext,Task> test)
    {
        await using var db = new AppDbContext(options);
        try { await test(db); Console.WriteLine($"PASS {name}"); }
        catch (Exception e) { Console.WriteLine($"FAIL {name}: {e.GetBaseException().Message}"); Environment.ExitCode = 1; }
    }
    foreach (var year in new[] { 2024, 2025, 2026 })
        await Test($"BC-{year}", async db => {
            var reports = new BaoCaoService(db);
            var cash = await reports.GetThuChiLoiNhuanTheoQuyAsync(year);
            Check(cash.Rows.Count == 3 && cash.Rows.All(r => r.TongCong == r.Q1+r.Q2+r.Q3+r.Q4), "Tổng bốn quý");
            var projected = await reports.GetPhanTichTheoKyAsync(year,"san_pham","quy","top_10");
            Check(projected.KyList.Count == 4 && projected.Items.Count <= 10, "Kỳ hoặc số hàng");
            Check(projected.Items.All(r => r.GiaTriTheoKy.Values.Sum() == r.TongNam), "Tổng doanh thu sản phẩm");
            var invoice = await db.HoaDons.Where(h => h.NgayXuatHoaDon.AddHours(7).Year == year).SumAsync(h => (decimal?)h.TongTien) ?? 0;
            Check(cash.Rows.Single(r=>r.MaChiTieu=="tong_thu").TongCong==invoice, "Tổng thu khác tổng hóa đơn");
            Console.WriteLine($"  {year}: thu={invoice}; top={projected.Items.Count}");
        });
    await Test("KHO", async db => {
        var line = await db.ChiTietNhapHangs.FirstAsync();
        var product = await db.SanPhams.AsNoTracking().SingleAsync(p=>p.MaSanPham==line.MaSanPham);
        line.SoLuong += 3;
        await db.SaveChangesAsync();
        var stock = await db.SanPhams.Where(p=>p.MaSanPham==line.MaSanPham).Select(p=>p.SoLuongTon).SingleAsync();
        Check(stock==product.SoLuongTon+3, "Tồn kho nhập");
    });
    await Test("BAN-HUY", async db => {
        var product = await db.SanPhams.FirstAsync(p=>p.SoLuongTon>=2);
        var oldStock = product.SoLuongTon;
        var order = new SnackShop.Domain.Entities.DonHang {
            MaDonHang=Guid.NewGuid(), MaCode="QA-DEMO", MaKhachHang=await db.KhachHangs.Select(k=>k.MaNguoiDung).FirstAsync(),
            TenNguoiNhan="Demo", SdtNguoiNhan="0000000000", DiaChiGiaoHang="Demo", NgayTao=DateTime.UtcNow
        };
        db.DonHangs.Add(order); await db.SaveChangesAsync();
        db.ChiTietDonHangs.Add(new() {MaChiTietDonHang=Guid.NewGuid(), MaDonHang=order.MaDonHang,
            MaSanPham=product.MaSanPham, SoLuong=2, DonGia=product.GiaBan});
        await db.SaveChangesAsync(); await db.Entry(product).ReloadAsync(); await db.Entry(order).ReloadAsync();
        Check(product.SoLuongTon==oldStock-2 && order.TienHang==2*product.GiaBan,"Xuất kho hoặc tiền hàng");
        order.TrangThaiDonHang=SnackShop.Domain.Enums.TrangThaiDonHang.DaHuy;
        await db.SaveChangesAsync(); await db.Entry(product).ReloadAsync();
        Check(product.SoLuongTon==oldStock && await db.LichSuDonHangs.CountAsync(l=>l.MaDonHang==order.MaDonHang)==2,"Hoàn kho hoặc lịch sử");
    });
    foreach (var kind in new[]{"products","employees","customers"})
        await Test("EXCEL-"+kind, async db => {
            var actor=new TestManager();
            using var cache=new MemoryCache(new MemoryCacheOptions());
            var mapper=new MapperConfiguration(c=>c.AddProfile<MappingProfile>()).CreateMapper();
            var imports=new ExcelImportService(db,new NguoiDungService(db,mapper,new PasswordHasher(),actor),
                new SanPhamService(db,null!),cache,actor);
            using var book=new XLWorkbook();
            var sheet=book.AddWorksheet("Demo");
            var fields=ExcelImportService.Columns(kind);
            for(int i=0;i<fields.Length;i++) sheet.Cell(1,i+1).Value=fields[i];
            var category=await db.LoaiSanPhams.Select(c=>c.MaLoaiSanPham).FirstAsync();
            var values=kind=="products"?new[]{"Demo Test",category.ToString(),"15000"}:
                kind=="customers"?new[]{"Demo","Test","test.customer@example.invalid","Demo-only-2026!"}:
                new[]{"Demo","Test","test.staff@example.invalid","Demo-only-2026!","6000000"};
            for(int i=0;i<values.Length;i++) sheet.Cell(2,i+1).Value=values[i];
            using var file=new MemoryStream(); book.SaveAs(file); file.Position=0;
            Task<int> Count()=>kind=="products"?db.SanPhams.CountAsync():db.NguoiDungs.CountAsync();
            var before=await Count();
            var result=JsonSerializer.SerializeToElement(await imports.PreviewAsync(kind,file,default));
            Check(await Count()==before && result.GetProperty("token").ValueKind==JsonValueKind.String,"Preview và token");
            var token=result.GetProperty("token").GetGuid();
            Check(await imports.ConfirmAsync(kind,token,default)==1 && await Count()==before+1,"Ghi một dòng");
            try { await imports.ConfirmAsync(kind,token,default); throw new InvalidOperationException("Token dùng lại được"); }
            catch(AppException e) when(e.StatusCode==409) {}
        });
    await Test("EXPORT",async db=>{
        var reports=new BaoCaoService(db);
        var xlsx=await reports.ExportExcelAsync("profit-quarter",2026,null,null);
        using var book=new XLWorkbook(new MemoryStream(xlsx));
        Check(book.Worksheets.Any(s=>s.LastRowUsed()?.RowNumber()>3),"Workbook không có dữ liệu");
        var pdf=await reports.ExportPdfAsync("profit-quarter",2026,null,null);
        Check(pdf.Length>1024 && pdf.AsSpan(0,5).SequenceEqual("%PDF-"u8),"Định dạng PDF");
        Console.WriteLine($"  Excel={xlsx.Length} B; PDF={pdf.Length} B");
    });
}
finally
{
    await Execute(master,$"DROP DATABASE [{database}]");
}
static void Check(bool condition,string message) { if(!condition) throw new InvalidDataException(message); }
sealed class TestManager : ICurrentUser
{
    public Guid? Id {get;} = Guid.NewGuid();
    public string? Email => "qa@example.invalid";
    public string? Role => "admin";
}
