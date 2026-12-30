using EnterpriseIT.Application.Interfaces;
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
public class StaleStatusService(IServiceScopeFactory scopeFactory, ILogger<StaleStatusService> logger, IAgentNotifier agents) : BackgroundService
{
    public override async Task StartAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var count = await db.Machines
            .Where(m => m.Status == MachineStatus.Online)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.Status, MachineStatus.Offline), ct);
        if (count > 0) logger.LogInformation("Marked {Count} PCs offline until their agents reconnect", count);
        await base.StartAsync(ct);
    }

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        // A disconnect may coincide with a database outage. Repair only orphaned rows, and
        // compare the observed timestamp again in SQL so a reconnect wins over this scan.
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        while (await timer.WaitForNextTickAsync(ct))
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var cutoff = DateTimeOffset.UtcNow.AddSeconds(-90);
                var stale = await db.Machines.Where(m => m.Status == MachineStatus.Online &&
                    (m.LastSeenAt == null || m.LastSeenAt < cutoff))
                    .Select(m => new { m.Id, m.LastSeenAt }).ToListAsync(ct);
                foreach (var row in stale)
                {
                    if (agents.IsConnected(row.Id)) continue;
                    await db.Machines.Where(m => m.Id == row.Id && m.Status == MachineStatus.Online &&
                        m.LastSeenAt == row.LastSeenAt)
                        .ExecuteUpdateAsync(s => s.SetProperty(m => m.Status, MachineStatus.Offline), ct);
                }
            }
            catch (Exception e) when (!ct.IsCancellationRequested)
            {
                logger.LogWarning(e, "Could not reconcile stale machine status. Will retry on next scan.");
            }
        }
    }
}
