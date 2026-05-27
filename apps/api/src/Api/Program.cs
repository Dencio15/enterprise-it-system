using System.Text;
using EnterpriseIT.Api.Hubs;
using EnterpriseIT.Api.Services;
using EnterpriseIT.Api.WebSockets;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Infrastructure;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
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

        // SignalR hubs receive JWT from query string
        options.Events = new JwtBearerEvents
        {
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

// CORS — allow configured origins (Tauri) + any chrome-extension:// origin
var corsOrigins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.SetIsOriginAllowed(origin =>
                  corsOrigins.Contains(origin) ||
                  origin.StartsWith("chrome-extension://", StringComparison.OrdinalIgnoreCase))
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials()));

// Infrastructure services (repositories, JWT, audit)
builder.Services.AddInfrastructure();

// Background services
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
            passwordHash: BCrypt.Net.BCrypt.HashPassword("Admin@123"));
        db.Users.Add(adminUser);
        db.SaveChanges();
        Console.WriteLine("[DEV] Seeded admin user — username: admin, password: Admin@123");
    }
}

app.UseCors();
app.UseWebSockets();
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
