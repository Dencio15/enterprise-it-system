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
    public async Task<IActionResult> Create([FromBody] CreateInventoryCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Created($"/api/inventory/{result.Value.Id}", result.Value);
    }

    [HttpPut("/api/inventory/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateInventoryBody body, CancellationToken ct)
    {
        var result = await sender.Send(new UpdateInventoryCommand(id, body.Name, body.Type, body.SerialNumber), ct);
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

public record UpdateInventoryBody(string Name, string? Type, string? SerialNumber);
