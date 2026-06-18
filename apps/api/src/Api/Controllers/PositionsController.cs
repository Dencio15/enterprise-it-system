using EnterpriseIT.Application.Features.Positions.GetAll;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize]
public class PositionsController(ISender sender) : ControllerBase
{
    [HttpGet("/api/positions")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetPositionsQuery(), ct);
        return Ok(result.Value);
    }
}
