using EnterpriseIT.Api.WebSockets;
using EnterpriseIT.Application.Features.Machines.AssignEmployee;
using EnterpriseIT.Application.Features.Machines.Delete;
using EnterpriseIT.Application.Features.Machines.GetAlerts;
using EnterpriseIT.Application.Features.Machines.ResetKey;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Application.Features.Machines.GetAll;
using EnterpriseIT.Application.Features.Machines.GetMetrics;
using EnterpriseIT.Application.Features.Machines.Register;
using EnterpriseIT.Application.Features.Remote;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
public class MachinesController(ISender sender, IAgentConnectionManager connections) : ControllerBase
{
    /// <summary>Returns all registered machines. Requires JWT auth.</summary>
    [Authorize(Roles = Roles.ItReaders)]
    [HttpGet("/api/machines")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetMachinesQuery(), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.ItReaders)]
    [HttpGet("/api/machines/alerts")]
    public async Task<IActionResult> GetAlerts(CancellationToken ct) =>
        Ok((await sender.Send(new GetMachineAlertsQuery(), ct)).Value);

    [Authorize(Roles = Roles.ItReaders)]
    [HttpGet("/api/machines/{id:guid}/metrics")]
    public async Task<IActionResult> GetMetrics(Guid id, [FromQuery] int limit = 60, CancellationToken ct = default)
    {
        var result = await sender.Send(new GetMachineMetricsQuery(id, limit), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPut("/api/machines/{id:guid}/employee")]
    public async Task<IActionResult> AssignEmployee(Guid id, [FromBody] AssignEmployeeBody body, CancellationToken ct) =>
        NoContentOrError(await sender.Send(new AssignEmployeeCommand(id, body.EmployeeId), ct));

    /// <summary>Lets a reinstalled PC register again. Its old key stops working.</summary>
    [Authorize(Roles = Roles.Admin)]
    [HttpPost("/api/machines/{id:guid}/reset-key")]
    public async Task<IActionResult> ResetKey(Guid id, CancellationToken ct)
    {
        var gate = connections.Gate(id);
        await gate.WaitAsync(ct);
        try
        {
            var result = await sender.Send(new ResetMachineKeyCommand(id), ct);
            if (result.IsSuccess) connections.Abort(id);
            return NoContentOrError(result);
        }
        finally { gate.Release(); }
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("/api/machines/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        NoContentOrError(await sender.Send(new DeleteMachineCommand(id), ct));

    /// <summary>Asks the person at the PC to let the caller see it, or see and control it.</summary>
    [Authorize(Roles = Roles.Editors)]
    [HttpPost("/api/machines/{id:guid}/remote")]
    public async Task<IActionResult> StartRemote(Guid id, [FromBody] StartRemoteBody body, CancellationToken ct)
    {
        var result = await sender.Send(new StartRemoteCommand(id, body.Control, body.ConnectionId), ct);
        return result.IsSuccess ? Ok(new { sessionId = result.Value }) : NoContentOrError(result.ToResult());
    }

    private IActionResult NoContentOrError(FluentResults.Result result)
    {
        if (result.IsSuccess) return NoContent();
        var error = result.Errors[0].Message;
        return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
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

public record AssignEmployeeBody(Guid? EmployeeId);
public record StartRemoteBody(bool Control, string ConnectionId);
