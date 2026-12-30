using EnterpriseIT.Application.Features.Users.Activate;
using EnterpriseIT.Application.Features.Users.SetRole;
using EnterpriseIT.Domain.Entities;
using System.Security.Claims;
using EnterpriseIT.Application.Features.Users.ChangePassword;
using EnterpriseIT.Application.Features.Users.Create;
using EnterpriseIT.Application.Features.Users.Deactivate;
using EnterpriseIT.Application.Features.Users.GetAll;
using EnterpriseIT.Application.Features.Users.UpdateProfile;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/users")]
public class UsersController(ISender sender) : ControllerBase
{
    public record CreateUserRequest(string Username, string Email, string Password, string Role, Guid? EmployeeId);
    public record SetRoleRequest(string Role);
    public record ChangePasswordRequest(string NewPassword, string? CurrentPassword);
    public record UpdateProfileRequest(string Username, string Email);

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetUsersQuery(), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateUserRequest body, CancellationToken ct)
    {
        var requestedById = GetCallerId();
        var result = await sender.Send(new CreateUserCommand(body.Username, body.Email, body.Password, body.Role, body.EmployeeId, requestedById), ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPost("{id:guid}/activate")]
    public async Task<IActionResult> Activate(Guid id, CancellationToken ct) =>
        NoContentOrError(await sender.Send(new ActivateUserCommand(id), ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:guid}/role")]
    public async Task<IActionResult> SetRole(Guid id, [FromBody] SetRoleRequest body, CancellationToken ct) =>
        NoContentOrError(await sender.Send(new SetUserRoleCommand(id, body.Role), ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        var requestedById = GetCallerId();
        var result = await sender.Send(new DeactivateUserCommand(id, requestedById), ct);
        if (result.IsFailed)
        {
            var error = result.Errors[0].Message;
            return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
        }
        return NoContent();
    }

    [HttpPatch("{id:guid}/password")]
    public async Task<IActionResult> ChangePassword(Guid id, [FromBody] ChangePasswordRequest body, CancellationToken ct)
    {
        var requestedById = GetCallerId();
        var result = await sender.Send(new ChangePasswordCommand(id, body.NewPassword, body.CurrentPassword, requestedById), ct);
        if (result.IsFailed)
        {
            var error = result.Errors[0].Message;
            return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
        }
        return NoContent();
    }

    [HttpPatch("{id:guid}")]
    public async Task<IActionResult> UpdateProfile(Guid id, [FromBody] UpdateProfileRequest body, CancellationToken ct)
    {
        var requestedById = GetCallerId();
        var result = await sender.Send(new UpdateProfileCommand(id, body.Username, body.Email, requestedById), ct);
        if (result.IsFailed)
        {
            var error = result.Errors[0].Message;
            return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
        }
        return Ok(result.Value);
    }

    private IActionResult NoContentOrError(FluentResults.Result result)
    {
        if (result.IsSuccess) return NoContent();
        var error = result.Errors[0].Message;
        return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
    }

    private Guid? GetCallerId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var id) ? id : null;
    }
}
