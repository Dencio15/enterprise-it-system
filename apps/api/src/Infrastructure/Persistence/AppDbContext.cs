using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Employee> Employees => Set<Employee>();
    public DbSet<Machine> Machines => Set<Machine>();
    public DbSet<MachineMetric> MachineMetrics => Set<MachineMetric>();
    public DbSet<MachineMetric1m> MachineMetrics1m => Set<MachineMetric1m>();
    public DbSet<AppTask> Tasks => Set<AppTask>();
    public DbSet<Inventory> Inventory => Set<Inventory>();
    public DbSet<CanvasLayout> CanvasLayouts => Set<CanvasLayout>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<Form> Forms => Set<Form>();
    public DbSet<UserSettings> UserSettings => Set<UserSettings>();
    public DbSet<FormActionToken> FormActionTokens => Set<FormActionToken>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<Position> Positions => Set<Position>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
