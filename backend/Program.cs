using System.ComponentModel.DataAnnotations;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var b = WebApplication.CreateBuilder(args);
string Need(string k) => b.Configuration[k] ?? throw new InvalidOperationException($"Set {k}");
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(Need("JWT_KEY")));
if (key.KeySize < 256) throw new InvalidOperationException("JWT_KEY needs 32+ characters");

b.Services.AddDbContext<Db>(o => o.UseNpgsql(Need("DATABASE_URL")));
b.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o => {
  o.MapInboundClaims = false;
  o.TokenValidationParameters = new() { IssuerSigningKey = key, ValidateIssuer = false, ValidateAudience = false };
  o.Events = new() { OnTokenValidated = async c => {
    var db = c.HttpContext.RequestServices.GetRequiredService<Db>();
    var u = await db.Admins.FindAsync(int.Parse(c.Principal!.FindFirstValue("sub")!));
    if (u is null || u.TokenVersion.ToString() != c.Principal!.FindFirstValue("ver")) c.Fail("Session ended");
  } };
});
b.Services.AddAuthorization();
b.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(Need("CORS_ORIGIN").Split(',', StringSplitOptions.TrimEntries)).AllowAnyHeader().AllowAnyMethod()));
b.Services.AddRateLimiter(o => { o.RejectionStatusCode = 429; o.AddPolicy("login", c =>
  RateLimitPartition.GetFixedWindowLimiter(c.Connection.RemoteIpAddress?.ToString() ?? "?", _ => new() { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) })); });
b.Services.AddEndpointsApiExplorer().AddSwaggerGen().AddProblemDetails();

var app = b.Build();
var fwd = new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor };
fwd.KnownNetworks.Clear(); fwd.KnownProxies.Clear();
app.UseForwardedHeaders(fwd);
app.UseExceptionHandler();
app.UseCors(); app.UseRateLimiter(); app.UseAuthentication(); app.UseAuthorization();
if (app.Environment.IsDevelopment()) { app.UseSwagger(); app.UseSwaggerUI(); }

var hasher = new PasswordHasher<AdminUser>();
using (var s = app.Services.CreateScope()) {
  var db = s.ServiceProvider.GetRequiredService<Db>();
  db.Database.Migrate();
  if (!db.Admins.Any()) {
    var u = new AdminUser { Email = Need("ADMIN_EMAIL").Trim().ToLower() };
    var pw = Need("ADMIN_PASSWORD");
    if (pw.Length < 12) throw new InvalidOperationException("ADMIN_PASSWORD needs 12+ characters");
    u.PasswordHash = hasher.HashPassword(u, pw);
    db.Add(u); db.SaveChanges();
  }
}

app.MapGet("/api/projects", (Db db) => db.Projects.AsNoTracking().Where(p => p.Published).OrderBy(p => p.Order).ThenBy(p => p.Id).ToListAsync());

app.MapPost("/api/auth/login", async (Login x, Db db) => {
  var email = (x.Email ?? "").Trim().ToLower();
  var u = await db.Admins.SingleOrDefaultAsync(a => a.Email == email);
  if (u is null || hasher.VerifyHashedPassword(u, u.PasswordHash, x.Password ?? "") == PasswordVerificationResult.Failed) return Results.Unauthorized();
  var t = new JwtSecurityToken(claims: [new("sub", u.Id.ToString()), new("ver", u.TokenVersion.ToString())],
    expires: DateTime.UtcNow.AddHours(1), signingCredentials: new(key, SecurityAlgorithms.HmacSha256));
  return Results.Ok(new { token = new JwtSecurityTokenHandler().WriteToken(t) });
}).RequireRateLimiting("login");

var admin = app.MapGroup("/api/admin").RequireAuthorization();
admin.MapGet("/projects", (Db db) => db.Projects.AsNoTracking().OrderBy(p => p.Order).ThenBy(p => p.Id).ToListAsync());
admin.MapPost("/projects", (Project p, Db db) => Save(0, p, db));
admin.MapPut("/projects/{id:int}", (int id, Project p, Db db) => Save(id, p, db));
admin.MapDelete("/projects/{id:int}", async (int id, Db db) =>
  await db.Projects.Where(p => p.Id == id).ExecuteDeleteAsync() == 0 ? Results.NotFound() : Results.NoContent());
admin.MapPost("/password", async (PasswordChange x, ClaimsPrincipal me, Db db) => {
  var u = (await db.Admins.FindAsync(int.Parse(me.FindFirstValue("sub")!)))!;
  if ((x.Next?.Length ?? 0) < 12 || hasher.VerifyHashedPassword(u, u.PasswordHash, x.Current ?? "") == PasswordVerificationResult.Failed)
    return Results.BadRequest(new { error = "Check your current password; the new one needs 12+ characters." });
  u.PasswordHash = hasher.HashPassword(u, x.Next!); u.TokenVersion++;
  await db.SaveChangesAsync(); return Results.NoContent();
});
Content.Map(app, admin);
Content.MapSite(app, admin);
Content.MapMedia(app, admin);
app.Run();

static async Task<IResult> Save(int id, Project input, Db db) {
  var errors = new List<ValidationResult>();
  if (!Validator.TryValidateObject(input, new(input), errors, true)) return Results.BadRequest(new { error = errors[0].ErrorMessage });
  input.Images = (input.Images ?? []).Select(x => x.Trim()).Where(x => x != "").ToList();
  foreach (var url in new[] { input.GithubUrl, input.DemoUrl, input.ImageUrl }.Concat(input.Images))
    if (!string.IsNullOrEmpty(url) && !(Uri.TryCreate(url, UriKind.Absolute, out var u) && (u.Scheme == "https" || u.Scheme == "http")))
      return Results.BadRequest(new { error = "Links must start with http:// or https://" });
  var p = id == 0 ? new Project { CreatedAt = DateTime.UtcNow } : await db.Projects.FindAsync(id);
  if (p is null) return Results.NotFound();
  input.Id = p.Id; input.CreatedAt = p.CreatedAt; input.UpdatedAt = DateTime.UtcNow;
  if (id == 0) db.Add(p = input); else db.Entry(p).CurrentValues.SetValues(input);
  await db.SaveChangesAsync(); return Results.Ok(p);
}
record Login(string? Email, string? Password);
record PasswordChange(string? Current, string? Next);
