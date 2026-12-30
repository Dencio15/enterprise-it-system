using EnterpriseIT.Application.DTOs.Tasks;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.Dispatch;

public class DispatchTaskCommandHandler(
    ITaskRepository taskRepo,
    IMachineRepository machineRepo,
    IAgentNotifier agentNotifier,
    IAuditService audit) : IRequestHandler<DispatchTaskCommand, Result<TaskDto>>
{
    public async Task<Result<TaskDto>> Handle(DispatchTaskCommand request, CancellationToken ct)
    {
        var machine = await machineRepo.GetByIdAsync(request.MachineId, ct);
        if (machine is null)
            return Result.Fail("Machine not found.");

        // Work-order actions handled by humans, not the agent.
        bool isAgentCommand = request.Action is not ("assign" or "unassign");

        if (isAgentCommand && !agentNotifier.IsConnected(request.MachineId))
            return Result.Fail("Agent is not currently connected.");

        if (!isAgentCommand && await taskRepo.HasOpenPlacementAsync(request.MachineId, ct))
            return Result.Fail("This PC already has an open move. Complete or fail that task first.");

        var task = AppTask.Create(request.MachineId, request.Action, request.Payload, request.RequestedById);
        await taskRepo.AddAsync(task, ct);
        await taskRepo.SaveChangesAsync(ct);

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
