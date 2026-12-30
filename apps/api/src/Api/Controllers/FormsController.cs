using EnterpriseIT.Domain.Entities;
using System.Security.Claims;
using EnterpriseIT.Application.Features.Forms.Approve;
using EnterpriseIT.Application.Features.Forms.Create;
using EnterpriseIT.Application.Features.Forms.Delete;
using EnterpriseIT.Application.Features.Forms.EmailAction;
using EnterpriseIT.Application.Features.Forms.GetAll;
using EnterpriseIT.Application.Features.Forms.GetPdf;
using EnterpriseIT.Application.Features.Forms.Reject;
using EnterpriseIT.Application.Features.Forms.Submit;
using EnterpriseIT.Application.Features.Forms.UpdateDraft;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize(Roles = Roles.ItReaders)]
[Route("api/forms")]
public class FormsController(ISender sender) : ControllerBase
{
    public record CreateFormRequest(string Type, string Title, string Payload, Guid? EmployeeId);
    public record UpdateFormRequest(string Title, string Payload, Guid? EmployeeId);
    public record NoteRequest(string? Note);

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetFormsQuery(), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateFormRequest body, CancellationToken ct)
    {
        var userId = GetCallerId();
        if (userId is null) return Unauthorized();
        var result = await sender.Send(new CreateFormCommand(body.Type, body.Title, body.Payload, body.EmployeeId, userId.Value), ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Created($"/api/forms/{result.Value.Id}", result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateFormRequest body, CancellationToken ct)
    {
        var userId = GetCallerId();
        if (userId is null) return Unauthorized();
        var result = await sender.Send(new UpdateFormDraftCommand(id, body.Title, body.Payload, body.EmployeeId, userId.Value), ct);
        if (result.IsFailed)
        {
            var msg = result.Errors[0].Message;
            return msg.Contains("not found") ? NotFound() : BadRequest(new { error = msg });
        }
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpPost("{id:guid}/submit")]
    public async Task<IActionResult> Submit(Guid id, CancellationToken ct)
    {
        var userId = GetCallerId();
        if (userId is null) return Unauthorized();
        var result = await sender.Send(new SubmitFormCommand(id, userId.Value), ct);
        if (result.IsFailed)
        {
            var msg = result.Errors[0].Message;
            return msg.Contains("not found") ? NotFound() : BadRequest(new { error = msg });
        }
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, [FromBody] NoteRequest body, CancellationToken ct)
    {
        var userId = GetCallerId();
        var result = await sender.Send(new ApproveFormCommand(id, body.Note, userId), ct);
        if (result.IsFailed)
        {
            var msg = result.Errors[0].Message;
            return msg.Contains("not found") ? NotFound() : BadRequest(new { error = msg });
        }
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPost("{id:guid}/reject")]
    public async Task<IActionResult> Reject(Guid id, [FromBody] NoteRequest body, CancellationToken ct)
    {
        var userId = GetCallerId();
        if (userId is null) return Unauthorized();
        var result = await sender.Send(new RejectFormCommand(id, body.Note, userId.Value), ct);
        if (result.IsFailed)
        {
            var msg = result.Errors[0].Message;
            return msg.Contains("not found") ? NotFound() : BadRequest(new { error = msg });
        }
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.Editors)]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var userId = GetCallerId();
        if (userId is null) return Unauthorized();
        var result = await sender.Send(new DeleteFormCommand(id, userId.Value), ct);
        if (result.IsFailed)
        {
            var msg = result.Errors[0].Message;
            return msg.Contains("not found") ? NotFound() : BadRequest(new { error = msg });
        }
        return NoContent();
    }

    [HttpGet("{id:guid}/pdf")]
    public async Task<IActionResult> GetPdf(Guid id, CancellationToken ct)
    {
        var result = await sender.Send(new GetFormPdfQuery(id), ct);
        if (result.IsFailed)
            return result.Errors[0].Message.Contains("not found") ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return File(result.Value, "application/pdf", $"Form_{id}.pdf");
    }

    // ── Email action endpoint (no auth — token is the credential) ──────────────
    [AllowAnonymous]
    [HttpGet("email-action")]
    public async Task<IActionResult> EmailAction([FromQuery] string token, CancellationToken ct)
    {
        var result = await sender.Send(new EmailActionCommand(token ?? "", Confirm: false), ct);
        return Content(
            result.IsSuccess
                ? ResultPage("Please confirm", result.Value, true, "<form method=\"post\"><button style=\"margin-top:24px;padding:12px 28px;border:0;border-radius:8px;background:#1d4ed8;color:#fff;font-size:15px;cursor:pointer;\">Yes, confirm</button></form>")
                : ResultPage("This link does not work", result.Errors[0].Message, false),
            "text/html");
    }

    [AllowAnonymous]
    [HttpPost("email-action")]
    public async Task<IActionResult> ConfirmEmailAction([FromQuery] string token, CancellationToken ct)
    {
        var result = await sender.Send(new EmailActionCommand(token ?? "", Confirm: true), ct);
        return Content(
            result.IsSuccess
                ? ResultPage("Done", result.Value, true)
                : ResultPage("Nothing was changed", result.Errors[0].Message, false),
            "text/html");
    }

    private static string ResultPage(string heading, string message, bool success, string action = "") => $"""
        <!DOCTYPE html>
        <html>
        <head><meta charset="UTF-8"><title>{heading}</title></head>
        <body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;">
          <div style="background:#fff;border-radius:12px;padding:40px 48px;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.08);max-width:420px;">
            <div style="font-size:48px;margin-bottom:16px;">{(success ? "✓" : "✕")}</div>
            <h1 style="margin:0 0 8px;color:{(success ? "#15803d" : "#b91c1c")};font-size:22px;">{heading}</h1>
            <p style="margin:0;color:#475569;font-size:15px;">{System.Net.WebUtility.HtmlEncode(message)}</p>
            {action}
            <p style="margin:24px 0 0;color:#94a3b8;font-size:12px;">{(action == "" ? "You can close this window." : "Nothing happens until you confirm.")}</p>
          </div>
        </body>
        </html>
        """;

    private Guid? GetCallerId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var id) ? id : null;
    }
}
