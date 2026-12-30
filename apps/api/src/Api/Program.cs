using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;
using System.Text;
using EnterpriseIT.Api.Hubs;
using EnterpriseIT.Api.Services;
using EnterpriseIT.Api.WebSockets;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Infrastructure;
using EnterpriseIT.Infrastructure.Persistence;
using EnterpriseIT.Application.Features.Forms;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Database
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Authentication
var jwtSecret = builder.Configuration["Jwt:Secret"]
    ?? throw new InvalidOperationException("Jwt:Secret is not configured.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret))
        };

        options.Events = new JwtBearerEvents
        {
            // Role and active state come from the database on every request, so a change works at once
            OnTokenValidated = async context =>
            {
                var sessions = context.HttpContext.RequestServices.GetRequiredService<LoginSessions>();
                var id = LoginSessions.SessionId(context.Principal);
                var state = id == null ? null : await sessions.ReadAsync(id.Value, context.HttpContext.RequestAborted);
                if (state == null || context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier) != state.UserId.ToString())
                {
                    context.Fail("Session ended.");
                    return;
                }
                var identity = (ClaimsIdentity)context.Principal.Identity!;
                foreach (var claim in identity.FindAll(ClaimTypes.Role).ToList()) identity.RemoveClaim(claim);
                identity.AddClaim(new Claim(ClaimTypes.Role, state.Role));
                context.HttpContext.Items[typeof(LoginSessions.State)] = state;
            },
            // SignalR hubs receive JWT from query string
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                    context.Token = accessToken;
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<LoginSessions>();
builder.Services.AddScoped<ILoginSessions>(sp => sp.GetRequiredService<LoginSessions>());
builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();
builder.Services.AddDataProtection().SetApplicationName("EnterpriseIT");
builder.Services.AddSingleton<ISecretProtector, SecretProtector>();
builder.Services.AddSingleton(builder.Configuration.GetSection("Forms").Get<FormApprovalOptions>() ?? new FormApprovalOptions());

// MediatR
builder.Services.AddMediatR(cfg =>
    cfg.RegisterServicesFromAssemblies(
        typeof(EnterpriseIT.Application.AssemblyMarker).Assembly));

// SignalR
builder.Services.AddSignalR(options => options.AddFilter<SessionFilter>());

// SignalR task notifier
builder.Services.AddTransient<ITaskNotifier, SignalRTaskNotifier>();

// Agent WebSocket connection manager (singleton — tracks live connections)
builder.Services.AddSingleton<AgentConnectionManager>();
builder.Services.AddSingleton<IAgentConnectionManager>(sp => sp.GetRequiredService<AgentConnectionManager>());
builder.Services.AddSingleton<EnterpriseIT.Application.Interfaces.IAgentNotifier>(sp => sp.GetRequiredService<AgentConnectionManager>());
builder.Services.AddTransient<AgentWebSocketHandler>();
builder.Services.AddSingleton<IRemoteSessions, RemoteSessions>();
builder.Services.AddTransient<IRemoteViewer, SignalRRemoteViewer>();

// CORS for Tauri dev
var corsOrigins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(corsOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials()));

// Infrastructure services (repositories, JWT, audit)
builder.Services.AddInfrastructure();

// Background services
builder.Services.AddHostedService<EnterpriseIT.Infrastructure.Services.StaleStatusService>();
builder.Services.AddHostedService<EnterpriseIT.Infrastructure.Services.MetricsRetentionService>();

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();

    if (!db.Users.Any())
    {
        var adminUser = EnterpriseIT.Domain.Entities.User.Create(
            username: "admin",
            email: "admin@enterprise.local",
            passwordHash: BCrypt.Net.BCrypt.HashPassword("Admin@123"),
            role: EnterpriseIT.Domain.Entities.Roles.Admin);
        db.Users.Add(adminUser);
        db.SaveChanges();
        Console.WriteLine("[DEV] Seeded admin user — username: admin, password: Admin@123");
    }
}

app.UseCors();
app.Use(async (context, next) =>
{
    try { await next(); }
    catch (DbUpdateException e) when (context.Request.Path == "/api/agent/register" &&
        e.InnerException is Npgsql.PostgresException { SqlState: "23505" })
    {
        context.Response.StatusCode = StatusCodes.Status409Conflict;
        await context.Response.WriteAsJsonAsync(new { error = "Registration changed concurrently. Retry with the same enrollment key." });
    }
    catch (DbUpdateConcurrencyException) when (!context.Response.HasStarted)
    {
        context.Response.StatusCode = StatusCodes.Status409Conflict;
        await context.Response.WriteAsJsonAsync(new { error = "The plan or task changed. Refresh and review the latest version before retrying." });
    }
});
// An agent that vanished without closing (power cut, cable) is dropped after a missed ping
app.UseWebSockets(new WebSocketOptions
{
    KeepAliveInterval = TimeSpan.FromSeconds(30),
    KeepAliveTimeout = TimeSpan.FromSeconds(30)
});
app.UseAuthentication();
app.UseAuthorization();

// Agent WebSocket endpoint
app.Use(async (context, next) =>
{
    if (context.Request.Path == "/ws/agent" && context.WebSockets.IsWebSocketRequest)
    {
        var handler = context.RequestServices.GetRequiredService<AgentWebSocketHandler>();
        await handler.HandleAsync(context);
    }
    else
    {
        await next();
    }
});

app.MapControllers();
app.MapHub<MachineHub>("/hubs/machines", options => options.CloseOnAuthenticationExpiration = true);

app.Run();
