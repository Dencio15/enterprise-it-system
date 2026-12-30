using EnterpriseIT.Application.DTOs.Tasks;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.GetRecent;

public record GetRecentTasksQuery(int Page = 1, int PageSize = 10, Guid? MachineId = null, string? Status = null, string? Search = null) : IRequest<Result<PagedTasksDto>>;
