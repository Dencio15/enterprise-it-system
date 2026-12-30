using EnterpriseIT.Application.DTOs.Tasks;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.GetRecent;

public class GetRecentTasksQueryHandler(ITaskRepository repo)
    : IRequestHandler<GetRecentTasksQuery, Result<PagedTasksDto>>
{
    public async Task<Result<PagedTasksDto>> Handle(GetRecentTasksQuery request, CancellationToken ct)
    {
        var page = Math.Max(1, request.Page);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);

        Domain.Enums.TaskStatus? status = Enum.TryParse<Domain.Enums.TaskStatus>(request.Status, true, out var parsed) ? parsed : null;

        var tasks = await repo.GetPagedAsync(page, pageSize, request.MachineId, status, request.Search?.Trim(), ct);
        var total = await repo.GetCountAsync(request.MachineId, status, request.Search?.Trim(), ct);

        var dtos = tasks.Select(t => new TaskDto(
            t.Id, t.MachineId, t.Machine?.Hostname,
            t.Action, t.Payload, t.Status.ToString(),
            t.Output, t.CreatedAt, t.UpdatedAt, t.CreatedBy?.Username)).ToList();

        return Result.Ok(new PagedTasksDto(dtos, total));
    }
}
