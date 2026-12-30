using EnterpriseIT.Application.Features.Tasks.Dispatch;
using System.Text.Json;
using EnterpriseIT.Application.Features.Canvas;
using EnterpriseIT.Application.Features.Tasks.UpdateStatus;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using EnterpriseIT.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Npgsql;

// Run through run.ps1. No application configuration or live connection string is read.
var port = int.Parse(args.Single());
var password = Environment.GetEnvironmentVariable("PLACEMENT_TEST_PASSWORD") ?? throw new InvalidOperationException();
var config = new NpgsqlConnectionStringBuilder {
    Host = "127.0.0.1", Port = port, Username = "placement_test", Password = password,
    Database = "postgres", Pooling = false
};
var options = new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(config.ConnectionString).Options;
await using var db = new AppDbContext(options);
await db.Database.MigrateAsync();
Check(!db.Database.HasPendingModelChanges(), "model matches migrations");
var pc = Machine.Register("fixture", "00:00:00:00:00:01", null, null, null, null, "test");
var layout = CanvasLayout.Create("Fixture", 1);
string Plan(string second) => JsonSerializer.Serialize(new { rooms = new[] { new { slots = new[] {
    new { id = "a", machineId = (string?)pc.Id.ToString() }, new { id = second, machineId = (string?)null }
} } }, custom = "preserve" });
layout.UpdateLayout(Plan("b"), layout.UpdatedAt);
var move = AppTask.Create(pc.Id, "assign", JsonSerializer.Serialize(new { layoutId = layout.Id, slotId = "b", sourceSlotId = "a" }), null);
db.AddRange(pc, layout, move);
await db.SaveChangesAsync();
var effects = new Effects();
UpdateTaskStatusCommandHandler Handler(AppDbContext ctx) => new(new TaskRepository(ctx), new CanvasRepository(ctx), effects, effects, new InventoryRepository(ctx));
Check(!Placement.SameAssignments(Plan("b"), "{\"rooms\":[]}"), "occupied desk deletion rejected");
Check(!Placement.SameAssignments(Plan("b"), Plan("a")), "duplicate slot rejected");
Check(!Placement.SameAssignments(Plan("b"), Plan("b").Replace(pc.Id.ToString(), "pending:" + pc.Id)), "overlay rejected");
foreach (var payload in new[] { "{}", "bad", JsonSerializer.Serialize(new { layoutId = layout.Id, slotId = "a", sourceSlotId = "b" }),
    JsonSerializer.Serialize(new { layoutId = layout.Id, slotId = "b", sourceSlotId = "a", displacedMachineId = Guid.NewGuid() }) })
    Check(Placement.Check(AppTask.Create(pc.Id, "assign", payload, null), [layout], true) != null && layout.LayoutJson == Plan("b"), "invalid move preserves source");

// Two readers hold the same persisted version. The second write must fail at SaveChanges.
await using var stale = new AppDbContext(options);
var old = await stale.CanvasLayouts.SingleAsync();
layout.UpdateLayout(Plan("c"), layout.UpdatedAt);
await db.SaveChangesAsync();
old.UpdateLayout(Plan("d"), old.UpdatedAt);
await Conflict(() => stale.SaveChangesAsync());
db.ChangeTracker.Clear();
var complete = new UpdateTaskStatusCommand(move.Id, "completed", null, null);
Check((await Handler(db).Handle(complete, default)).IsFailed, "deleted destination blocks completion");
db.ChangeTracker.Clear();
layout = await db.CanvasLayouts.SingleAsync();
Check(layout.LayoutJson.Contains(pc.Id.ToString()) && !(await db.Tasks.SingleAsync()).IsFinished && effects.Count == 0, "task stays open, no notification");
layout.UpdateLayout(Plan("b"), layout.UpdatedAt);
await db.SaveChangesAsync();

// A losing completion must roll back both writes, even when only the task row conflicts.
await using var loser = new AppDbContext(options);
await loser.Tasks.SingleAsync();
await Handler(db).Handle(complete with { Status = "cancelled" }, default);
await Conflict(() => Handler(loser).Handle(complete, default));
db.ChangeTracker.Clear();
layout = await db.CanvasLayouts.SingleAsync();
Check(Placement.SameAssignments(Plan("b"), layout.LayoutJson), "cancellation wins without moving PC");
async Task Finish(string action, object payload)
{
    var task = AppTask.Create(pc.Id, action, JsonSerializer.Serialize(payload), null);
    db.Add(task);
    await db.SaveChangesAsync();
    Check((await Handler(db).Handle(complete with { TaskId = task.Id }, default)).IsSuccess, action);
    db.ChangeTracker.Clear();
    layout = await db.CanvasLayouts.SingleAsync();
}
await Finish("assign", new { layoutId = layout.Id, sourceSlotId = "a", slotId = "b" });
Check(layout.LayoutJson.Contains("preserve") && JsonDocument.Parse(layout.LayoutJson).RootElement.GetProperty("rooms")[0].GetProperty("slots")[1].GetProperty("machineId").GetGuid() == pc.Id, "move and custom data persisted");
await Finish("unassign", new { layoutId = layout.Id, slotId = "b" });
Check(!layout.LayoutJson.Contains(pc.Id.ToString()), "unassignment persisted");
await Finish("assign", new { layoutId = layout.Id, slotId = "a" });

async Task<bool> Dispatch()
{
    await using var ctx = new AppDbContext(options);
    var handler = new DispatchTaskCommandHandler(new TaskRepository(ctx), new MachineRepository(ctx),
        new CanvasRepository(ctx), effects, effects);
    return (await handler.Handle(new DispatchTaskCommand(pc.Id, "assign", move.Payload, null), default)).IsSuccess;
}
var competing = await Task.WhenAll(Dispatch(), Dispatch());
Check(competing.Count(ok => ok) == 1, "concurrent dispatch creates only one open move");
var pending = await db.Tasks.SingleAsync(t => t.Status == EnterpriseIT.Domain.Enums.TaskStatus.Pending);
await using var competingWriter = new AppDbContext(options);
await competingWriter.CanvasLayouts.SingleAsync();
layout.UpdateLayout(Plan("c"), layout.UpdatedAt);
await db.SaveChangesAsync();
await Conflict(() => Handler(competingWriter).Handle(complete with { TaskId = pending.Id }, default));
db.ChangeTracker.Clear();
Check(!(await db.Tasks.SingleAsync(t => t.Id == pending.Id)).IsFinished, "stale placement rolls back task");
Check((await Handler(db).Handle(complete with { TaskId = pending.Id, Status = "failed" }, default)).IsSuccess,
    "failed move leaves current layout untouched");
db.ChangeTracker.Clear();
Check(Placement.SameAssignments(Plan("c"), (await db.CanvasLayouts.SingleAsync()).LayoutJson), "source preserved after failure");

static async Task Conflict(Func<Task> save)
{
    try { await save(); }
    catch (DbUpdateConcurrencyException) { Console.WriteLine("PASS stale write rejected"); return; }
    throw new Exception("Stale write committed");
}
static void Check(bool ok, string name)
{
    if (!ok) throw new Exception(name);
    Console.WriteLine("PASS " + name);
}
sealed class Effects : IAuditService, ITaskNotifier, IAgentNotifier
{
    public int Count;
    public bool IsConnected(Guid machineId) => false;
    public Task SendAsync(Guid machineId, object message, CancellationToken ct = default) => throw new Exception("Manual move sent to agent");
    public Task LogAsync(string action, string? entityType = null, Guid? entityId = null, Guid? userId = null, string? details = null, CancellationToken ct = default)
        => Task.CompletedTask;
    public Task NotifyTaskStatusUpdatedAsync(Guid taskId, Guid machineId, string action, string status, string? output, CancellationToken ct = default)
    {
        Count++;
        return Task.CompletedTask;
    }
}
