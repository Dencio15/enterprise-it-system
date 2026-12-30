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
                var users = context.HttpContext.RequestServices.GetRequiredService<IUserRepository>();
                var id = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var user = Guid.TryParse(id, out var userId)
                    ? await users.GetByIdAsync(userId, context.HttpContext.RequestAborted)
                    : null;
                if (user is not { IsActive: true }) { context.Fail("This account is not active."); return; }
                ((ClaimsIdentity)context.Principal!.Identity!).AddClaim(new Claim(ClaimTypes.Role, user.Role));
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
builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();
builder.Services.AddDataProtection().SetApplicationName("EnterpriseIT");
builder.Services.AddSingleton<ISecretProtector, SecretProtector>();
builder.Services.AddSingleton(builder.Configuration.GetSection("Forms").Get<FormApprovalOptions>() ?? new FormApprovalOptions());

// MediatR
builder.Services.AddMediatR(cfg =>
    cfg.RegisterServicesFromAssemblies(
        typeof(EnterpriseIT.Application.AssemblyMarker).Assembly));

// SignalR
builder.Services.AddSignalR();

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
        var ws = await context.WebSockets.AcceptWebSocketAsync();
        var handler = context.RequestServices.GetRequiredService<AgentWebSocketHandler>();
        await handler.HandleAsync(context, ws);
    }
    else
    {
        await next();
    }
});

app.MapControllers();
app.MapHub<MachineHub>("/hubs/machines");

app.Run();
