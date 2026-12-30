using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Application.Features.Canvas.Create;
using EnterpriseIT.Application.Features.Canvas.Delete;
using EnterpriseIT.Application.Features.Canvas.GetAll;
using EnterpriseIT.Application.Features.Canvas.Save;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize(Roles = Roles.ItReaders)]
public class CanvasController(ISender sender) : ControllerBase
{
    [HttpGet("/api/canvas")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetCanvasLayoutsQuery(), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPost("/api/canvas")]
    public async Task<IActionResult> Create([FromBody] CreateCanvasLayoutCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Created($"/api/canvas/{result.Value.Id}", result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPut("/api/canvas/{id:guid}")]
    public async Task<IActionResult> Save(Guid id, [FromBody] SaveCanvasBody body, CancellationToken ct)
    {
        var result = await sender.Send(new SaveCanvasLayoutCommand(id, body.LayoutJson, body.ClientUpdatedAt), ct);
        if (result.IsFailed)
        {
            var error = result.Errors[0].Message;
            return error.Contains("not found") ? NotFound(new { error })
                 : error.Contains("modified by another") ? Conflict(new { error })
                 : BadRequest(new { error });
        }
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpDelete("/api/canvas/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var result = await sender.Send(new DeleteCanvasLayoutCommand(id), ct);
        if (result.IsFailed)
        {
            var error = result.Errors[0].Message;
            return error.Contains("not found") ? NotFound(new { error }) : Conflict(new { error });
        }
        return NoContent();
    }
}

public record SaveCanvasBody(string LayoutJson, DateTimeOffset ClientUpdatedAt);
