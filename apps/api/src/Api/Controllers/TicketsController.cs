using EnterpriseIT.Application.Features.Tickets;
using EnterpriseIT.Domain.Entities;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize(Roles = Roles.TicketReaders)]
public class TicketsController(ISender sender) : ControllerBase
{
    /// <summary>All tickets for IT. An agent only gets their own.</summary>
    [HttpGet("/api/tickets")]
    public async Task<IActionResult> GetPage([FromQuery] int page = 1, [FromQuery] int pageSize = 8, [FromQuery] string? status = null, [FromQuery] string? q = null, CancellationToken ct = default) =>
        Ok((await sender.Send(new GetTicketsQuery(page, pageSize, status, q), ct)).Value);

    [Authorize(Roles = Roles.TicketWriters)]
    [HttpPost("/api/tickets")]
    public async Task<IActionResult> Create([FromBody] CreateTicketCommand command, CancellationToken ct) => OkOrError(await sender.Send(command, ct));

    [Authorize(Roles = Roles.Editors)]
    [HttpPatch("/api/tickets/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateTicketBody body, CancellationToken ct) =>
        OkOrError(await sender.Send(new UpdateTicketCommand(id, body.Status, body.Resolution), ct));

    private IActionResult OkOrError<T>(FluentResults.Result<T> result)
    {
        if (result.IsSuccess) return Ok(result.Value);
        var error = result.Errors[0].Message;
        return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
    }
}

public record UpdateTicketBody(string Status, string? Resolution);
