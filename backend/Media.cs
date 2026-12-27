using System.Security;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

public class MediaFile { public int Id { get; set; } public string FileName { get; set; } = ""; public string ContentType { get; set; } = ""; public long Size { get; set; } public string Url { get; set; } = ""; public string PublicId { get; set; } = ""; public DateTime CreatedAt { get; set; } }
public class SiteSettings { public int Id { get; set; } public string? SiteTitle { get; set; } public string? SiteUrl { get; set; } public string? SeoTitle { get; set; } public string? SeoDescription { get; set; } public string? OgImageUrl { get; set; } public string? ResumeUrl { get; set; } public string? ResumeButtonText { get; set; } public bool ResumeEnabled { get; set; } }
public class AuditLog { public int Id { get; set; } public string Action { get; set; } = ""; public DateTime CreatedAt { get; set; } }
public partial class Db {
  public DbSet<MediaFile> MediaFiles => Set<MediaFile>();
  public DbSet<SiteSettings> Settings => Set<SiteSettings>();
  public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
}

public static partial class Content {
  public static void MapMedia(WebApplication app, RouteGroupBuilder admin) {
    app.Use(async (ctx, next) => {
      await next();
      if (ctx.Request.Path.StartsWithSegments("/api/admin") && ctx.Request.Method is "POST" or "PUT" or "DELETE" && ctx.Response.StatusCode < 300) {
        var db = ctx.RequestServices.GetRequiredService<Db>();
        db.ChangeTracker.Clear();
        db.Add(new AuditLog { Action = $"{ctx.Request.Method} {ctx.Request.Path}", CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
      }
    });
    admin.MapGet("/audit", (Db db) => db.AuditLogs.OrderByDescending(a => a.Id).Take(100).ToListAsync());
    admin.MapGet("/settings", async (Db db) => await db.Settings.AsNoTracking().FirstOrDefaultAsync() ?? new SiteSettings());
    admin.MapPut("/settings", async (SiteSettings input, Db db) => {
      if (Check(input) is { } error) return Results.BadRequest(new { error });
      var old = await db.Settings.FirstOrDefaultAsync();
      input.Id = old?.Id ?? 0;
      if (old is null) db.Add(input); else db.Entry(old).CurrentValues.SetValues(input);
      await db.SaveChangesAsync(); return Results.NoContent();
    });
    admin.MapGet("/media", (Db db) => db.MediaFiles.OrderByDescending(m => m.Id).ToListAsync());
    admin.MapPost("/media", async (IFormFile file, Db db, IConfiguration config) => {
      if (file.Length is 0 or > 5_000_000) return Results.BadRequest(new { error = "Files must be 5 MB or smaller." });
      using var ms = new MemoryStream(); await file.CopyToAsync(ms);
      var data = ms.ToArray();
      var type = Sniff(data);
      if (type is null) return Results.BadRequest(new { error = "Upload a PNG, JPEG, WebP or PDF file." });
      var pdf = type == "application/pdf";
      var result = await Cloudinary(config, pdf ? "raw" : "image", "upload", Guid.NewGuid().ToString("N") + (pdf ? ".pdf" : ""), data);
      if (result is null) return Results.BadRequest(new { error = "Storage rejected the upload. Check the Cloudinary settings." });
      db.Add(new MediaFile { FileName = Path.GetFileName(file.FileName), ContentType = type, Size = file.Length, CreatedAt = DateTime.UtcNow,
        Url = result.Value.GetProperty("secure_url").GetString()!, PublicId = result.Value.GetProperty("public_id").GetString()! });
      await db.SaveChangesAsync(); return Results.NoContent();
    }).DisableAntiforgery();
    admin.MapDelete("/media/{id:int}", async (int id, Db db, IConfiguration config) => {
      var m = await db.MediaFiles.FindAsync(id);
      if (m is null) return Results.NotFound();
      if (await Cloudinary(config, m.ContentType == "application/pdf" ? "raw" : "image", "destroy", m.PublicId, null) is null)
        return Results.BadRequest(new { error = "Storage could not delete the file." });
      db.Remove(m); await db.SaveChangesAsync(); return Results.NoContent();
    });
    app.MapGet("/robots.txt", async (Db db) => {
      var site = (await db.Settings.FirstOrDefaultAsync())?.SiteUrl?.TrimEnd('/');
      return Results.Text($"User-agent: *\nDisallow: /admin\n{(site is null ? "" : $"Sitemap: {site}/sitemap.xml\n")}");
    });
    app.MapGet("/sitemap.xml", async (Db db) => {
      var site = (await db.Settings.FirstOrDefaultAsync())?.SiteUrl?.TrimEnd('/');
      if (site is null) return Results.NotFound();
      var paths = (await db.Pages.Where(p => p.Visible).Select(p => "/" + p.Slug).ToListAsync()).Prepend("/");
      var urls = string.Concat(paths.Select(p => $"<url><loc>{SecurityElement.Escape(site + p)}</loc></url>"));
      return Results.Text($"<?xml version=\"1.0\" encoding=\"UTF-8\"?><urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">{urls}</urlset>", "application/xml");
    });
  }

  static string? Sniff(byte[] d) {
    var s = d.AsSpan();
    if (s.StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47 })) return "image/png";
    if (s.StartsWith(new byte[] { 0xFF, 0xD8, 0xFF })) return "image/jpeg";
    if (s.Length > 12 && s.StartsWith("RIFF"u8) && s[8..].StartsWith("WEBP"u8)) return "image/webp";
    return s.StartsWith("%PDF-"u8) ? "application/pdf" : null;
  }

  static readonly HttpClient Http = new();
  static async Task<JsonElement?> Cloudinary(IConfiguration c, string kind, string action, string publicId, byte[]? data) {
    var (cloud, key, secret) = (c["CLOUDINARY_CLOUD"], c["CLOUDINARY_KEY"], c["CLOUDINARY_SECRET"]);
    if (cloud is null || key is null || secret is null) return null;
    var time = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
    var signature = Convert.ToHexString(SHA1.HashData(Encoding.UTF8.GetBytes($"public_id={publicId}&timestamp={time}{secret}"))).ToLower();
    using var form = new MultipartFormDataContent {
      { new StringContent(publicId), "public_id" }, { new StringContent(time), "timestamp" },
      { new StringContent(key), "api_key" }, { new StringContent(signature), "signature" } };
    if (data != null) form.Add(new ByteArrayContent(data), "file", publicId);
    var response = await Http.PostAsync($"https://api.cloudinary.com/v1_1/{cloud}/{kind}/{action}", form);
  if (!response.IsSuccessStatusCode) Console.WriteLine($"CLOUDINARY ERROR {(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
    return response.IsSuccessStatusCode ? await response.Content.ReadFromJsonAsync<JsonElement>() : null;
  }
}
