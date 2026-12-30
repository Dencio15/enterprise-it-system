using EnterpriseIT.Application.DTOs.Machines;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Enums;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class MachineAlertRepository(AppDbContext db) : IMachineAlertRepository
{
    /// <summary>Agents send every few seconds. A longer silence means we do not know what the PC did.</summary>
    private static readonly TimeSpan MaxGap = TimeSpan.FromSeconds(90);

    public async Task<IReadOnlyList<MachineAlertDto>> GetOfflineAsync(TimeSpan longerThan, CancellationToken ct = default)
    {
        var before = DateTimeOffset.UtcNow - longerThan;
        return await db.Machines
            .Where(m => m.Status == MachineStatus.Offline && m.LastSeenAt != null && m.LastSeenAt < before)
            .OrderByDescending(m => m.LastSeenAt)
            .Select(m => new MachineAlertDto(m.Id, m.Hostname, "offline", null, m.LastSeenAt))
            .ToListAsync(ct);
    }

    // The joins below look up each online PC through the (MachineId, RecordedAt) index instead of reading a day of metrics

    public async Task<IReadOnlyList<MachineAlertDto>> GetDiskBelowAsync(int freePct, CancellationToken ct = default) =>
        await db.Database.SqlQuery<MachineAlertDto>($"""
            SELECT m."Id" AS "MachineId", m."Hostname", 'disk' AS "Kind", last."DiskFreePct"::int AS "Value", NULL::timestamptz AS "Since"
            FROM "Machines" m
            CROSS JOIN LATERAL (
                SELECT "DiskFreePct" FROM "MachineMetrics"
                WHERE "MachineId" = m."Id" ORDER BY "RecordedAt" DESC LIMIT 1
            ) last
            WHERE m."Status" = 'Online' AND last."DiskFreePct" < {freePct}
            ORDER BY last."DiskFreePct", m."Hostname"
            """).ToListAsync(ct);

    public async Task<IReadOnlyList<MachineAlertDto>> GetCpuAtLeastAsync(int pct, TimeSpan during, CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        var start = now - during;
        // The sample that was current when the period began may be a little older than the period
        var from = start - MaxGap;
        return await db.Database.SqlQuery<MachineAlertDto>($"""
            SELECT m."Id" AS "MachineId", m."Hostname", 'cpu' AS "Kind", s.avg AS "Value", NULL::timestamptz AS "Since"
            FROM "Machines" m
            CROSS JOIN LATERAL (
                SELECT round(avg("CpuPct") FILTER (WHERE "RecordedAt" >= {start}))::int AS avg,
                       bool_and(coalesce("CpuPct", 0) >= {pct}) FILTER (WHERE "RecordedAt" >= {start} OR before_start) AS high,
                       bool_or(before_start) AS covered,
                       max("RecordedAt") AS latest,
                       max(gap) FILTER (WHERE "RecordedAt" >= {start}) AS gap
                FROM (
                    SELECT "CpuPct", "RecordedAt",
                           "RecordedAt" - lag("RecordedAt") OVER w AS gap,
                           "RecordedAt" < {start} AND coalesce(lead("RecordedAt") OVER w >= {start}, true) AS before_start
                    FROM "MachineMetrics"
                    WHERE "MachineId" = m."Id" AND "RecordedAt" >= {from}
                    WINDOW w AS (ORDER BY "RecordedAt")
                ) x
            ) s
            WHERE m."Status" = 'Online' AND s.high AND s.covered AND s.gap <= {MaxGap} AND s.latest >= {now - MaxGap}
            ORDER BY s.avg DESC, m."Hostname"
            """).ToListAsync(ct);
    }
}
