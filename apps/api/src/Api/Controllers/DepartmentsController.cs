using EnterpriseIT.Application.Features.Departments.GetAll;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize]
public class DepartmentsController(ISender sender) : ControllerBase
{
    [HttpGet("/api/departments")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetDepartmentsQuery(), ct);
        return Ok(result.Value);
    }
}
