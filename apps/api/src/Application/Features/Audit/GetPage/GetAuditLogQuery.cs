using EnterpriseIT.Application.DTOs.Audit;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Audit.GetPage;

public record GetAuditLogQuery(int Page, int PageSize, string? Search) : IRequest<Result<PagedAuditDto>>;

public class GetAuditLogQueryHandler(IAuditLogRepository repo) : IRequestHandler<GetAuditLogQuery, Result<PagedAuditDto>>
{
    public async Task<Result<PagedAuditDto>> Handle(GetAuditLogQuery request, CancellationToken ct) =>
        Result.Ok(await repo.GetPagedAsync(Math.Max(1, request.Page), Math.Clamp(request.PageSize, 1, 100), request.Search?.Trim(), ct));
}
