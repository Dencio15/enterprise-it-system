using EnterpriseIT.Application.Features.Canvas;
using EnterpriseIT.Application.Features.Inventory.Move;
using EnterpriseIT.Application.DTOs.Tasks;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.Dispatch;

public class DispatchTaskCommandHandler(
    ITaskRepository taskRepo,
    IMachineRepository machineRepo,
    ICanvasRepository canvasRepo,
    IAgentNotifier agentNotifier,
    IAuditService audit) : IRequestHandler<DispatchTaskCommand, Result<TaskDto>>
{
    public async Task<Result<TaskDto>> Handle(DispatchTaskCommand request, CancellationToken ct)
    {
        var machine = await machineRepo.GetByIdAsync(request.MachineId, ct);
        if (machine is null)
            return Result.Fail("Machine not found.");
        if (ItemMove.Is(request.Action))
            return Result.Fail("Attach and detach items from the inventory or the PC's page.");

        // Work-order actions handled by humans, not the agent.
        bool isAgentCommand = request.Action is not ("assign" or "unassign");

        if (isAgentCommand && !agentNotifier.IsConnected(request.MachineId))
            return Result.Fail("Agent is not currently connected.");

        var task = AppTask.Create(request.MachineId, request.Action, request.Payload, request.RequestedById);
        if (!isAgentCommand)
        {
            var error = await canvasRepo.CommitPlacementAsync(task.MachineId, async () =>
            {
                if (await taskRepo.HasOpenPlacementAsync(task.MachineId, ct))
                    return "This PC already has an open move. Complete or cancel that task first.";
                var problem = Placement.Check(task, await canvasRepo.GetAllAsync(ct), apply: false);
                if (problem != null) return problem + " Refresh the floor plan before retrying.";
                await taskRepo.AddAsync(task, ct);
                return null;
            }, ct);
            if (error != null) return Result.Fail(error);
        }
        else
        {
            await taskRepo.AddAsync(task, ct);
            await taskRepo.SaveChangesAsync(ct);
        }

        // Only push to agent for real agent commands
        if (isAgentCommand)
        {
            await agentNotifier.SendAsync(request.MachineId, new
            {
                type    = "command",
                taskId  = task.Id.ToString(),
                action  = task.Action,
                payload = request.Payload
            }, ct);
        }

        await audit.LogAsync("TaskDispatched", "AppTask", task.Id,
            request.RequestedById,
            $"action={task.Action} machine={machine.Hostname}", ct);

        return Result.Ok(ToDto(task, machine.Hostname));
    }

    private static TaskDto ToDto(AppTask t, string? hostname = null) =>
        new(t.Id, t.MachineId, hostname, t.Action, t.Payload, t.Status.ToString(), t.Output, t.CreatedAt, t.UpdatedAt);
}
