using EnterpriseIT.Application.Features.Inventory.AssignMachine;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Application.Features.Inventory.Create;
using EnterpriseIT.Application.Features.Inventory.Delete;
using EnterpriseIT.Application.Features.Inventory.GetAll;
using EnterpriseIT.Application.Features.Inventory.Update;
using EnterpriseIT.Application.Features.Inventory.Move;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize(Roles = Roles.ItReaders)]
public class InventoryController(ISender sender) : ControllerBase
{
    [HttpGet("/api/inventory")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetInventoryQuery(), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPost("/api/inventory")]
    public async Task<IActionResult> Create([FromBody] CreateInventoryCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Created($"/api/inventory/{result.Value.Id}", result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPut("/api/inventory/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateInventoryBody body, CancellationToken ct)
    {
        var result = await sender.Send(new UpdateInventoryCommand(id, body.Name, body.Type, body.SerialNumber), ct);
        if (result.IsFailed)
            return result.Errors[0].Message == "Item not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return Ok(result.Value);
    }

    /// <summary>Creates the task to bring an item to a PC, or to take it away.</summary>
    [Authorize(Roles = Roles.Editors)]
    [HttpPost("/api/inventory/{id:guid}/move")]
    public async Task<IActionResult> Move(Guid id, [FromBody] MoveInventoryBody body, CancellationToken ct)
    {
        var result = await sender.Send(new RequestItemMoveCommand(id, body.MachineId, body.Reason), ct);
        if (result.IsSuccess) return Ok(result.Value);
        var error = result.Errors[0].Message;
        return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
    }

    /// <summary>Sets the PC at once, without a task. For importing what already stands somewhere.</summary>
    [Authorize(Roles = Roles.Editors)]
    [HttpPut("/api/inventory/{id:guid}/machine")]
    public async Task<IActionResult> Assign(Guid id, [FromBody] AssignInventoryBody body, CancellationToken ct)
    {
        var result = await sender.Send(new AssignInventoryCommand(id, body.MachineId), ct);
        if (result.IsSuccess) return NoContent();
        var error = result.Errors[0].Message;
        return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpDelete("/api/inventory/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var result = await sender.Send(new DeleteInventoryCommand(id), ct);
        if (result.IsFailed)
            return result.Errors[0].Message == "Item not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return NoContent();
    }
}

public record AssignInventoryBody(Guid? MachineId);
public record MoveInventoryBody(Guid? MachineId, string? Reason);
public record UpdateInventoryBody(string Name, string? Type, string? SerialNumber);
