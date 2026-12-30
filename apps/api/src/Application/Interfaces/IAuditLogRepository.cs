using EnterpriseIT.Application.DTOs.Audit;

namespace EnterpriseIT.Application.Interfaces;

public interface IAuditLogRepository
{
    Task<PagedAuditDto> GetPagedAsync(int page, int pageSize, string? search, CancellationToken ct = default);
}
