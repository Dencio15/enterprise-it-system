using EnterpriseIT.Domain.Enums;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EnterpriseIT.Infrastructure.Services;

/// <summary>
/// No agent is connected when the server starts, but PCs are still marked online if the last run crashed.
/// shortcut: assumes one API server, a second one would reset the PCs of the first.
/// </summary>
public class StaleStatusService(IServiceScopeFactory scopeFactory, ILogger<StaleStatusService> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var count = await db.Machines
            .Where(m => m.Status == MachineStatus.Online)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.Status, MachineStatus.Offline), ct);
        if (count > 0) logger.LogInformation("Marked {Count} PCs offline until their agents reconnect", count);
    }

    public Task StopAsync(CancellationToken ct) => Task.CompletedTask;
}
