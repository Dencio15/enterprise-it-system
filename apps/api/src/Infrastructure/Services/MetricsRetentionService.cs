using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EnterpriseIT.Infrastructure.Services;

public class MetricsRetentionService(
    IServiceScopeFactory scopeFactory,
    ILogger<MetricsRetentionService> logger) : BackgroundService
{
    private static readonly TimeSpan RunInterval = TimeSpan.FromHours(1);
    private static readonly TimeSpan RawRetention = TimeSpan.FromHours(24);
    private static readonly TimeSpan AggRetention = TimeSpan.FromDays(7);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);

        using var timer = new PeriodicTimer(RunInterval);
        do
        {
            try
            {
                await RunRetentionAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "MetricsRetentionService run failed");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task RunRetentionAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var rawCutoff = DateTimeOffset.UtcNow - RawRetention;
        var aggCutoff = DateTimeOffset.UtcNow - AggRetention;

        // 1. Aggregate raw rows older than 24h into 1-minute buckets (idempotent).
        var aggregated = await db.Database.ExecuteSqlAsync($"""
            INSERT INTO "MachineMetrics1m"
                ("MachineId", "BucketAt",
                 "AvgCpuPct", "AvgRamPct", "AvgDiskGb",
                 "AvgNetUpKbps", "AvgNetDnKbps", "SampleCount")
            SELECT
                "MachineId",
                date_trunc('minute', "RecordedAt") AS "BucketAt",
                ROUND(AVG("CpuPct"))::smallint,
                ROUND(AVG("RamPct"))::smallint,
                ROUND(AVG("DiskGb"))::smallint,
                ROUND(AVG("NetUpKbps"))::int,
                ROUND(AVG("NetDnKbps"))::int,
                COUNT(*)::int
            FROM "MachineMetrics"
            WHERE "RecordedAt" < {rawCutoff}
            GROUP BY "MachineId", date_trunc('minute', "RecordedAt")
            ON CONFLICT ("MachineId", "BucketAt") DO NOTHING
            """, ct);

        // 2. Delete aggregated raw rows
        var deleted = await db.Database.ExecuteSqlAsync(
            $"""DELETE FROM "MachineMetrics" WHERE "RecordedAt" < {rawCutoff}""", ct);

        // 3. Prune 1-minute rows older than 7 days
        var pruned = await db.Database.ExecuteSqlAsync(
            $"""DELETE FROM "MachineMetrics1m" WHERE "BucketAt" < {aggCutoff}""", ct);

        logger.LogInformation(
            "MetricsRetention: {Aggregated} buckets written, {Deleted} raw rows deleted, {Pruned} 1m rows pruned",
            aggregated, deleted, pruned);
    }
}
