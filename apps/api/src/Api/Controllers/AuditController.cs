using EnterpriseIT.Application.Features.Audit.GetPage;
using EnterpriseIT.Domain.Entities;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize(Roles = Roles.Admin)]
public class AuditController(ISender sender) : ControllerBase
{
    [HttpGet("/api/audit")]
    public async Task<IActionResult> GetPage([FromQuery] int page = 1, [FromQuery] int pageSize = 25, [FromQuery] string? q = null, CancellationToken ct = default) =>
        Ok((await sender.Send(new GetAuditLogQuery(page, pageSize, q), ct)).Value);
}
