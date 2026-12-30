using System.Security.Claims;
using EnterpriseIT.Application.Features.UserSettings.Get;
using EnterpriseIT.Application.Features.UserSettings.Upsert;
using EnterpriseIT.Domain.Entities;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
// Only the mail account that sends forms is kept here
[Authorize(Roles = Roles.Editors)]
[Route("api/user-settings")]
public class UserSettingsController(ISender sender) : ControllerBase
{
    public record UpsertSettingsRequest(string? GmailSender, string? GmailAppPass);

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var userId = GetCallerId();
        if (userId is null) return Unauthorized();
        var result = await sender.Send(new GetUserSettingsQuery(userId.Value), ct);
        return Ok(result.Value);
    }

    [HttpPut]
    public async Task<IActionResult> Upsert([FromBody] UpsertSettingsRequest body, CancellationToken ct)
    {
        var userId = GetCallerId();
        if (userId is null) return Unauthorized();
        var result = await sender.Send(new UpsertUserSettingsCommand(userId.Value, body.GmailSender, body.GmailAppPass), ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Ok(result.Value);
    }

    private Guid? GetCallerId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var id) ? id : null;
    }
}
