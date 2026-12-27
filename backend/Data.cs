using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

public class AdminUser { public int Id { get; set; } public string Email { get; set; } = ""; public string PasswordHash { get; set; } = ""; public int TokenVersion { get; set; } }
public class Project {
  public int Id { get; set; }
  [Required, MaxLength(120)] public string Title { get; set; } = "";
  [Required, MaxLength(500)] public string Summary { get; set; } = "";
  [MaxLength(300)] public string Tech { get; set; } = "";
  [MaxLength(500)] public string? GithubUrl { get; set; }
  [MaxLength(500)] public string? DemoUrl { get; set; }
  public string? FullDescription { get; set; }
  public string? Category { get; set; }
  public string? ImageUrl { get; set; }
  public List<string> Images { get; set; } = [];
  public bool Featured { get; set; }
  public int Order { get; set; }
  public bool Published { get; set; }
  public DateTime CreatedAt { get; set; }
  public DateTime UpdatedAt { get; set; }
}
public partial class Db(DbContextOptions<Db> o) : DbContext(o) {
  public DbSet<AdminUser> Admins => Set<AdminUser>();
  public DbSet<Project> Projects => Set<Project>();
  protected override void OnModelCreating(ModelBuilder b) {
    b.Entity<Skill>().HasOne<SkillCategory>().WithMany().HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
    b.Entity<PageSection>().HasOne<Page>().WithMany().HasForeignKey(x => x.PageId).OnDelete(DeleteBehavior.Cascade);
    b.Entity<Page>().HasIndex(x => x.Slug).IsUnique();
    b.Entity<AdminUser>().HasIndex(x => x.Email).IsUnique();
    b.Entity<Project>().HasIndex(x => new { x.Published, x.Order });
  }
}
