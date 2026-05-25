using EnterpriseIT.Application.DTOs.Tasks;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.GetRecent;

public record GetRecentTasksQuery(int Limit = 20, Guid? MachineId = null) : IRequest<Result<IReadOnlyList<TaskDto>>>;
