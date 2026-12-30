using System.Security.Claims;
using System.Security.Cryptography;
using EnterpriseIT.Application.DTOs.Auth;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Api.Services;

public sealed class LoginSessions(AppDbContext db, IJwtTokenService jwt, IDataProtectionProvider keys,
    IHttpContextAccessor accessor) : ILoginSessions
{
    private const string Cookie = "enterprise-it-session";
    private readonly IDataProtector protector = keys.CreateProtector("EnterpriseIT.login-session.v1");
    private HttpContext Http => accessor.HttpContext!;
    public static Guid? SessionId(ClaimsPrincipal? principal) =>
        Guid.TryParse(principal?.FindFirstValue("session_id"), out var id) ? id : null;

    // WebView2 treats localhost as trustworthy. The packaged Tauri origin and localhost API are cross-site.
    private bool CrossSiteCookie => Http.Request.IsHttps ||
        (Http.Request.Host.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) &&
         Http.Request.Headers.Origin == "http://tauri.localhost");

    private CookieOptions Options(DateTimeOffset until) => new()
    {
        HttpOnly = true, Secure = CrossSiteCookie, Path = "/api/auth",
        SameSite = CrossSiteCookie ? SameSiteMode.None : SameSiteMode.Lax,
        Expires = until, IsEssential = true
    };

    public Guid? CookieId()
    {
        if (!Http.Request.Cookies.TryGetValue(Cookie, out var cookie)) return null;
        try { return Guid.TryParse(protector.Unprotect(cookie), out var id) ? id : null; }
        catch (CryptographicException) { return null; }
    }

    public async Task<LoginResponse?> StartAsync(User user, CancellationToken ct)
    {
        if (!Roles.IsValid(user.Role)) return null;
        var id = Guid.NewGuid();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Serialize creation with the account-change trigger. A stale password check cannot create a session.
        var valid = await db.Database.SqlQuery<Guid>($"""
            SELECT "Id" AS "Value" FROM "Users" WHERE "Id" = {user.Id} AND "IsActive"
                AND "Role" = {user.Role} AND "PasswordHash" = {user.PasswordHash} FOR UPDATE
            """).ToListAsync(ct);
        if (valid.Count == 0) return null;
        await db.Database.ExecuteSqlRawAsync("""DELETE FROM "LoginSessions" WHERE "IdleUntil" <= now()""", ct);
        if (CookieId() is Guid prior) await RevokeAsync(prior, ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "LoginSessions" VALUES ({id}, {user.Id}, now() + interval '30 minutes')
            """, ct);
        var response = await RenewAsync(id, ct);
        await tx.CommitAsync(ct);
        return response;
    }

    public sealed record State(Guid UserId, string Username, string Role, DateTimeOffset IdleUntil);

    public async Task<State?> ReadAsync(Guid id, CancellationToken ct)
    {
        var state = await db.Database.SqlQuery<State>($"""
            SELECT s."UserId", u."Username", u."Role", s."IdleUntil"
            FROM "LoginSessions" s JOIN "Users" u ON s."UserId" = u."Id"
            WHERE s."Id" = {id} AND u."IsActive" AND s."IdleUntil" > now()
            """).SingleOrDefaultAsync(ct);
        return Roles.IsValid(state?.Role) ? state : null;
    }

    public async Task<LoginResponse?> RenewAsync(Guid id, CancellationToken ct)
    {
        var state = await ReadAsync(id, ct);
        if (state == null) return null;
        var user = await db.Users.AsNoTracking().SingleAsync(u => u.Id == state.UserId, ct);
        if (!user.IsActive || user.Role != state.Role) return null;
        var expiry = jwt.GetExpiry();
        var token = jwt.GenerateToken(user, id, expiry);
        Http.Response.Cookies.Append(Cookie, protector.Protect(id.ToString()), Options(state.IdleUntil));
        return new LoginResponse(token, expiry, user.Username, user.Role, user.Id, state.IdleUntil);
    }

    public async Task<State?> ActivityAsync(Guid id, CancellationToken ct)
    {
        var changed = await db.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE "LoginSessions" SET "IdleUntil" = clock_timestamp() + interval '30 minutes'
            WHERE "Id" = {id} AND "IdleUntil" > clock_timestamp()
            """, ct);
        if (changed != 1) return null;
        var state = await ReadAsync(id, ct);
        if (state != null && CookieId() == id)
            Http.Response.Cookies.Append(Cookie, protector.Protect(id.ToString()), Options(state.IdleUntil));
        return state;
    }

    public Task RevokeAsync(Guid id, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"""DELETE FROM "LoginSessions" WHERE "Id" = {id}""", ct);

    public void ClearCookie() => Http.Response.Cookies.Delete(Cookie, Options(DateTimeOffset.UtcNow));
}
