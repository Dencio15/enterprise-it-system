using EnterpriseIT.Application.DTOs.Tasks;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.GetRecent;

public class GetRecentTasksQueryHandler(ITaskRepository repo)
    : IRequestHandler<GetRecentTasksQuery, Result<IReadOnlyList<TaskDto>>>
{
    public async Task<Result<IReadOnlyList<TaskDto>>> Handle(GetRecentTasksQuery request, CancellationToken ct)
    {
        var tasks = request.MachineId.HasValue
            ? await repo.GetByMachineIdAsync(request.MachineId.Value, request.Limit, ct)
            : await repo.GetRecentAsync(request.Limit, ct);
        var dtos = tasks.Select(t => new TaskDto(
            t.Id, t.MachineId, t.Machine?.Hostname,
            t.Action, t.Payload, t.Status.ToString(),
            t.Output, t.CreatedAt, t.UpdatedAt)).ToList();
        return Result.Ok<IReadOnlyList<TaskDto>>(dtos);
    }
}
