using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Infrastructure.Repositories;
using EnterpriseIT.Infrastructure.Services;
using Microsoft.Extensions.DependencyInjection;

namespace EnterpriseIT.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services)
    {
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IMachineRepository, MachineRepository>();
        services.AddScoped<ITaskRepository, TaskRepository>();
        services.AddScoped<ITicketRepository, TicketRepository>();
        services.AddScoped<IEmployeeRepository, EmployeeRepository>();
        services.AddScoped<IInventoryRepository, InventoryRepository>();
        services.AddScoped<ICanvasRepository, CanvasRepository>();
        services.AddScoped<IMetricsRepository, MetricsRepository>();
        services.AddScoped<IJwtTokenService, JwtTokenService>();
        services.AddScoped<IPasswordHasher, PasswordHasher>();
        services.AddScoped<IAuditService, AuditService>();
        services.AddScoped<IMachineAlertRepository, MachineAlertRepository>();
        services.AddScoped<IAuditLogRepository, AuditLogRepository>();
        services.AddScoped<IFormRepository, FormRepository>();
        services.AddScoped<IUserSettingsRepository, UserSettingsRepository>();
        services.AddScoped<IFormActionTokenRepository, FormActionTokenRepository>();
        services.AddScoped<IEmailService, MailKitEmailService>();
        services.AddScoped<IPdfService, QuestPdfService>();
        return services;
    }
}
