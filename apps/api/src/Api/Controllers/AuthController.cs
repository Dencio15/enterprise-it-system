using EnterpriseIT.Api.Services;
using Microsoft.AspNetCore.Authorization;
using EnterpriseIT.Application.Features.Auth.Login;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/auth")]
public class AuthController(ISender sender, LoginSessions sessions) : ControllerBase
{
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);

        if (result.IsFailed)
            return Unauthorized(new { error = result.Errors[0].Message });

        return Ok(result.Value);
    }

    // Cookie endpoints require a non-simple header so only same-origin or explicitly allowed CORS clients can call them.
    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh(CancellationToken ct)
    {
        if (Request.Headers["X-Enterprise-Session"] != "1") return BadRequest();
        if (sessions.CookieId() is not Guid id) return Unauthorized();
        var response = await sessions.RenewAsync(id, ct);
        return response == null ? Unauthorized() : Ok(response);
    }

    [Authorize]
    [HttpGet("session")]
    public IActionResult Session() => Ok(HttpContext.Items[typeof(LoginSessions.State)]);

    [Authorize]
    [HttpPost("activity")]
    public async Task<IActionResult> Activity(CancellationToken ct)
    {
        var state = await sessions.ActivityAsync(LoginSessions.SessionId(User)!.Value, ct);
        return state == null ? Unauthorized() : Ok(state);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        if (Request.Headers["X-Enterprise-Session"] != "1") return BadRequest();
        var cookie = sessions.CookieId();
        var current = LoginSessions.SessionId(User) ?? cookie;
        if (current.HasValue) await sessions.RevokeAsync(current.Value, ct);
        if (cookie == current) sessions.ClearCookie();
        return NoContent();
    }
}
