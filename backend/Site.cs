using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

public class NavItem : Item { [Required, MaxLength(60)] public string Label { get; set; } = ""; [Required, MaxLength(500)] public string Target { get; set; } = ""; public int? ParentId { get; set; } }
public class Page : Item { [Required, MaxLength(120)] public string Title { get; set; } = ""; [Required, MaxLength(80)] public string Slug { get; set; } = ""; public string? Description { get; set; } public string? SeoTitle { get; set; } public string? SeoDescription { get; set; } }
public class PageSection : Item { public int PageId { get; set; } [Required] public string Type { get; set; } = ""; public string? Heading { get; set; } public string? Body { get; set; } public string? ImageUrl { get; set; } }
public class SocialLink : Item { [Required, MaxLength(60)] public string Name { get; set; } = ""; [Required] public string Url { get; set; } = ""; }
public class Message { public int Id { get; set; } public string Name { get; set; } = ""; public string Email { get; set; } = ""; public string Body { get; set; } = ""; public bool IsRead { get; set; } public DateTime CreatedAt { get; set; } }
public class ContactInput { [Required, MaxLength(100)] public string Name { get; set; } = ""; [Required, EmailAddress, MaxLength(200)] public string Email { get; set; } = ""; [Required, MaxLength(3000)] public string Body { get; set; } = ""; }

public partial class Db {
  public DbSet<NavItem> NavItems => Set<NavItem>();
  public DbSet<Page> Pages => Set<Page>();
  public DbSet<PageSection> PageSections => Set<PageSection>();
  public DbSet<SocialLink> SocialLinks => Set<SocialLink>();
  public DbSet<Message> Messages => Set<Message>();
}

public static partial class Content {
  public static void MapSite(WebApplication app, RouteGroupBuilder admin) {
    using (var scope = app.Services.CreateScope()) {
      var db = scope.ServiceProvider.GetRequiredService<Db>();
      if (!db.NavItems.Any()) {
        var names = new[] { "Home", "About", "Skills", "Experience", "Education", "Certifications", "Projects", "Contact" };
        db.AddRange(names.Select((n, i) => new NavItem { Label = n, Target = "/#" + n.ToLower(), Order = i, Visible = true, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow }));
        db.SaveChanges();
      }
    }
    app.MapGet("/api/layout", async (Db db) => new { nav = await Shown(db.NavItems), social = await Shown(db.SocialLinks) });
    app.MapGet("/api/pages/{slug}", async (string slug, Db db) => {
      var page = await db.Pages.AsNoTracking().FirstOrDefaultAsync(p => p.Slug == slug && p.Visible);
      return page is null ? Results.NotFound() : Results.Ok(new { page, sections = await db.PageSections.AsNoTracking().Where(s => s.PageId == page.Id && s.Visible).OrderBy(s => s.Order).ToListAsync() });
    });
    app.MapPost("/api/contact", async (ContactInput x, Db db) => {
      if (Check(x) is { } error) return Results.BadRequest(new { error });
      db.Add(new Message { Name = x.Name, Email = x.Email, Body = x.Body, CreatedAt = DateTime.UtcNow });
      await db.SaveChangesAsync(); return Results.NoContent();
    }).RequireRateLimiting("login");
    admin.MapGet("/messages", (Db db) => db.Messages.AsNoTracking().OrderByDescending(m => m.CreatedAt).ToListAsync());
    admin.MapPut("/messages/{id:int}", async (int id, Db db) =>
      await db.Messages.Where(m => m.Id == id).ExecuteUpdateAsync(s => s.SetProperty(m => m.IsRead, m => !m.IsRead)) == 0 ? Results.NotFound() : Results.NoContent());
    admin.MapDelete("/messages/{id:int}", async (int id, Db db) =>
      await db.Messages.Where(m => m.Id == id).ExecuteDeleteAsync() == 0 ? Results.NotFound() : Results.NoContent());
    Crud<NavItem>(admin, "nav"); Crud<Page>(admin, "pages"); Crud<PageSection>(admin, "sections"); Crud<SocialLink>(admin, "social");
  }

  static async Task<string?> CheckSite(object input, int id, Db db) {
    if (input is NavItem n) {
      if (!Regex.IsMatch(n.Target, @"^(/(?!/)|#|https?://|mailto:)")) return "Destination must start with /, #, http(s):// or mailto:";
      if (n.ParentId != null && (n.ParentId == id || !await db.NavItems.AnyAsync(x => x.Id == n.ParentId && x.ParentId == null) || await db.NavItems.AnyAsync(x => x.ParentId == id && id != 0)))
        return "Menus support one level of children.";
    }
    if (input is Page p) {
      if (!Regex.IsMatch(p.Slug, "^[a-z0-9]+(-[a-z0-9]+)*$") || p.Slug == "admin") return "Use lowercase letters, numbers and hyphens in the slug (not 'admin').";
      if (await db.Pages.AnyAsync(x => x.Slug == p.Slug && x.Id != id)) return "That slug is already used.";
    }
    if (input is PageSection s && !await db.Pages.AnyAsync(x => x.Id == s.PageId)) return "Choose a page.";
    return null;
  }
}
