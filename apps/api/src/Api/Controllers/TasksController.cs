using EnterpriseIT.Domain.Entities;
using System.Security.Claims;
using EnterpriseIT.Application.Features.Tasks.Dispatch;
using EnterpriseIT.Application.Features.Tasks.GetRecent;
using EnterpriseIT.Application.Features.Tasks.UpdateStatus;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize(Roles = Roles.ItReaders)]
public class TasksController(ISender sender) : ControllerBase
{
    public record DispatchRequest(string Action, string? Payload);
    public record UpdateStatusRequest(string Status, string? Output);

    [HttpGet("/api/tasks")]
    public async Task<IActionResult> GetRecent(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] Guid? machineId = null,
        [FromQuery] string? status = null,
        [FromQuery] string? q = null,
        CancellationToken ct = default)
    {
        var result = await sender.Send(new GetRecentTasksQuery(page, pageSize, machineId, status, q), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPatch("/api/tasks/{id:guid}/status")]
    public async Task<IActionResult> UpdateStatus(Guid id, [FromBody] UpdateStatusRequest body, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        Guid? updatedById = Guid.TryParse(userId, out var uid) ? uid : null;

        var result = await sender.Send(new UpdateTaskStatusCommand(id, body.Status, body.Output, updatedById), ct);
        if (result.IsFailed)
        {
            var error = result.Errors[0].Message;
            return error.StartsWith("Placement conflict:") ? Conflict(new { error })
                 : error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
        }
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPost("/api/machines/{machineId:guid}/tasks")]
    public async Task<IActionResult> Dispatch(Guid machineId, [FromBody] DispatchRequest body, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        Guid? requestedById = Guid.TryParse(userId, out var id) ? id : null;

        var command = new DispatchTaskCommand(machineId, body.Action, body.Payload, requestedById);
        var result = await sender.Send(command, ct);

        if (result.IsFailed)
        {
            var error = result.Errors[0].Message;
            return error.Contains("not found") ? NotFound(new { error })
                 : error.Contains("not currently connected") ? Conflict(new { error })
                 : BadRequest(new { error });
        }

        return Ok(result.Value);
    }
}
