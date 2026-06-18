using EnterpriseIT.Application.Features.Inventory.Create;
using EnterpriseIT.Application.Features.Inventory.Delete;
using EnterpriseIT.Application.Features.Inventory.GetAll;
using EnterpriseIT.Application.Features.Inventory.Update;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize]
public class InventoryController(ISender sender) : ControllerBase
{
    [HttpGet("/api/inventory")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetInventoryQuery(), ct);
        return Ok(result.Value);
    }

    [HttpPost("/api/inventory")]
    public async Task<IActionResult> Create([FromBody] CreateInventoryBody body, CancellationToken ct)
    {
        var result = await sender.Send(new CreateInventoryCommand(
            body.Name, body.Type, body.SerialNumber,
            body.Status, body.Condition, body.Vendor, body.PurchasePrice,
            body.PurchaseDate, body.WarrantyExpiresAt, body.Notes,
            body.AssignedMachineId, body.AssignedEmployeeId), ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Created($"/api/inventory/{result.Value.Id}", result.Value);
    }

    [HttpPut("/api/inventory/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] CreateInventoryBody body, CancellationToken ct)
    {
        var result = await sender.Send(new UpdateInventoryCommand(
            id, body.Name, body.Type, body.SerialNumber,
            body.Status, body.Condition, body.Vendor, body.PurchasePrice,
            body.PurchaseDate, body.WarrantyExpiresAt, body.Notes,
            body.AssignedMachineId, body.AssignedEmployeeId), ct);
        if (result.IsFailed)
            return result.Errors[0].Message == "Item not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return Ok(result.Value);
    }

    [HttpDelete("/api/inventory/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var result = await sender.Send(new DeleteInventoryCommand(id), ct);
        if (result.IsFailed)
            return result.Errors[0].Message == "Item not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return NoContent();
    }
}

public record CreateInventoryBody(
    string Name,
    string? Type,
    string? SerialNumber,
    string? Status,
    string? Condition,
    string? Vendor,
    decimal? PurchasePrice,
    DateOnly? PurchaseDate,
    DateOnly? WarrantyExpiresAt,
    string? Notes,
    Guid? AssignedMachineId,
    Guid? AssignedEmployeeId);
