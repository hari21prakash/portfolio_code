using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

public abstract class Item { public int Id { get; set; } public int Order { get; set; } public bool Visible { get; set; } public DateTime CreatedAt { get; set; } public DateTime UpdatedAt { get; set; } }
public class Profile {
  public int Id { get; set; }
  [Required, MaxLength(100)] public string Name { get; set; } = "";
  [MaxLength(150)] public string? Designation { get; set; }
  public string? TypingText { get; set; } public string? Intro { get; set; } public string? AvatarUrl { get; set; }
  public string? Email { get; set; } public string? Phone { get; set; } public string? Location { get; set; }
  public string? Biography { get; set; } public string? Objective { get; set; } public string? Summary { get; set; } public string? Interests { get; set; }
  public DateTime UpdatedAt { get; set; }
}
public class SkillCategory : Item { [Required, MaxLength(80)] public string Name { get; set; } = ""; }
public class Skill : Item { [Required, MaxLength(80)] public string Name { get; set; } = ""; public int CategoryId { get; set; } public string? IconUrl { get; set; } [Range(0, 100)] public int? Level { get; set; } }
public class Experience : Item {
  [Required] public string Company { get; set; } = ""; [Required] public string JobTitle { get; set; } = "";
  public string? EmploymentType { get; set; } public string? Location { get; set; }
  [Required] public DateOnly? StartDate { get; set; } public DateOnly? EndDate { get; set; } public bool IsCurrent { get; set; }
  public string? Responsibilities { get; set; } public string? Tech { get; set; } public string? LogoUrl { get; set; }
}
public class Education : Item {
  [Required] public string Institution { get; set; } = ""; [Required] public string Degree { get; set; } = "";
  public string? Department { get; set; } public string? University { get; set; }
  [Range(1950, 2100)] public int? StartYear { get; set; } [Range(1950, 2100)] public int? EndYear { get; set; }
  public string? Score { get; set; } public string? Description { get; set; }
}
public class Certification : Item {
  [Required] public string Name { get; set; } = ""; [Required] public string Issuer { get; set; } = "";
  public DateOnly? IssueDate { get; set; } public DateOnly? ExpiryDate { get; set; }
  public string? CertificateId { get; set; } public string? FileUrl { get; set; } public string? VerifyUrl { get; set; }
}
public partial class Db {
  public DbSet<Profile> Profiles => Set<Profile>();
  public DbSet<SkillCategory> SkillCategories => Set<SkillCategory>();
  public DbSet<Skill> Skills => Set<Skill>();
  public DbSet<Experience> Experiences => Set<Experience>();
  public DbSet<Education> Education => Set<Education>();
  public DbSet<Certification> Certifications => Set<Certification>();
}

public static partial class Content {
  public static void Map(WebApplication app, RouteGroupBuilder admin) {
    app.MapGet("/api/site", async (Db db) => new {
      profile = await db.Profiles.AsNoTracking().FirstOrDefaultAsync(),
      settings = await db.Settings.AsNoTracking().Select(s => new { s.SiteTitle, s.SeoTitle, s.SeoDescription, s.OgImageUrl, s.ResumeButtonText, ResumeUrl = s.ResumeEnabled ? s.ResumeUrl : null }).FirstOrDefaultAsync(),
      categories = await Shown(db.SkillCategories), skills = await Shown(db.Skills),
      experiences = await Shown(db.Experiences), education = await Shown(db.Education),
      certifications = await Shown(db.Certifications) });

    admin.MapGet("/profile", async (Db db) => await db.Profiles.AsNoTracking().FirstOrDefaultAsync() ?? new Profile());
    admin.MapPut("/profile", async (Profile input, Db db) => {
      if (Check(input) is { } error) return Results.BadRequest(new { error });
      var old = await db.Profiles.FirstOrDefaultAsync();
      input.Id = old?.Id ?? 0; input.UpdatedAt = DateTime.UtcNow;
      if (old is null) db.Add(input); else db.Entry(old).CurrentValues.SetValues(input);
      await db.SaveChangesAsync(); return Results.NoContent();
    });
    Crud<SkillCategory>(admin, "categories"); Crud<Skill>(admin, "skills"); Crud<Experience>(admin, "experiences");
    Crud<Education>(admin, "education"); Crud<Certification>(admin, "certifications");
  }

  static Task<List<T>> Shown<T>(DbSet<T> set) where T : Item =>
    set.AsNoTracking().Where(x => x.Visible).OrderBy(x => x.Order).ThenBy(x => x.Id).ToListAsync();

  static string? Check(object input) {
    var errors = new List<ValidationResult>();
    if (!Validator.TryValidateObject(input, new(input), errors, true)) return errors[0].ErrorMessage;
    foreach (var p in input.GetType().GetProperties().Where(p => p.Name.EndsWith("Url")))
      if (p.GetValue(input) is string s && s != "" && !(Uri.TryCreate(s, UriKind.Absolute, out var u) && (u.Scheme == "https" || u.Scheme == "http")))
        return "Links must start with http:// or https://";
    if (input is Experience e) { if (e.IsCurrent) e.EndDate = null; else if (e.EndDate < e.StartDate) return "End date is before start date."; }
    if (input is Education d && d.EndYear < d.StartYear) return "End year is before start year.";
    if (input is Certification c && c.ExpiryDate < c.IssueDate) return "Expiry date is before issue date.";
    return null;
  }

  static void Crud<T>(RouteGroupBuilder g, string name) where T : Item {
    g.MapGet($"/{name}", (Db db) => db.Set<T>().AsNoTracking().OrderBy(x => x.Order).ThenBy(x => x.Id).ToListAsync());
    g.MapPost($"/{name}", (T input, Db db) => Save(0, input, db));
    g.MapPut($"/{name}/{{id:int}}", (int id, T input, Db db) => Save(id, input, db));
    g.MapDelete($"/{name}/{{id:int}}", async (int id, Db db) => {
      var item = await db.Set<T>().FindAsync(id);
      if (item is null) return Results.NotFound();
      if (item is SkillCategory && await db.Skills.AnyAsync(s => s.CategoryId == id))
        return Results.BadRequest(new { error = "Move or delete this category's skills first." });
      if (item is NavItem && await db.NavItems.AnyAsync(n => n.ParentId == id)) return Results.BadRequest(new { error = "Delete or move the child items first." });
      db.Remove(item); await db.SaveChangesAsync(); return Results.NoContent();
    });
  }

  static async Task<IResult> Save<T>(int id, T input, Db db) where T : Item {
    if (Check(input) is { } error) return Results.BadRequest(new { error });
    if (input is Skill s && !await db.SkillCategories.AnyAsync(c => c.Id == s.CategoryId)) return Results.BadRequest(new { error = "Choose a category." });
    if (await CheckSite(input, id, db) is { } bad) return Results.BadRequest(new { error = bad });
    var old = id == 0 ? null : await db.Set<T>().FindAsync(id);
    if (id != 0 && old is null) return Results.NotFound();
    input.Id = id; input.CreatedAt = old?.CreatedAt ?? DateTime.UtcNow; input.UpdatedAt = DateTime.UtcNow;
    if (old is null) db.Add(input); else db.Entry(old).CurrentValues.SetValues(input);
    await db.SaveChangesAsync(); return Results.NoContent();
  }
}
