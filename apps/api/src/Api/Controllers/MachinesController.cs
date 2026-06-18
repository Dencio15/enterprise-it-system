using EnterpriseIT.Application.Features.Machines.GetAll;
using EnterpriseIT.Application.Features.Machines.GetMetrics;
using EnterpriseIT.Application.Features.Machines.Register;
using EnterpriseIT.Application.Features.Machines.Update;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
public class MachinesController(ISender sender) : ControllerBase
{
    /// <summary>Returns all registered machines. Requires JWT auth.</summary>
    [Authorize]
    [HttpGet("/api/machines")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetMachinesQuery(), ct);
        return Ok(result.Value);
    }

    [Authorize]
    [HttpGet("/api/machines/{id:guid}/metrics")]
    public async Task<IActionResult> GetMetrics(Guid id, [FromQuery] int limit = 60, CancellationToken ct = default)
    {
        var result = await sender.Send(new GetMachineMetricsQuery(id, limit), ct);
        return Ok(result.Value);
    }

    [Authorize]
    [HttpPatch("/api/machines/{id:guid}")]
    public async Task<IActionResult> UpdateMachine(Guid id, [FromBody] UpdateMachineBody body, CancellationToken ct)
    {
        var result = await sender.Send(new UpdateMachineCommand(id, body.Notes, body.Tags), ct);
        if (result.IsFailed)
            return result.Errors[0].Message == "Machine not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return Ok(result.Value);
    }

    /// <summary>Called by the Rust agent on first boot (no auth required).</summary>
    [HttpPost("/api/agent/register")]
    public async Task<IActionResult> Register([FromBody] RegisterMachineCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);

        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });

        return result.Value.IsNew
            ? Created(string.Empty, result.Value)
            : Ok(result.Value);
    }
}

public record UpdateMachineBody(string? Notes, List<string>? Tags);
