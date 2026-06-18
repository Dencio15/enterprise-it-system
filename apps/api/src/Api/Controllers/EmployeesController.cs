using EnterpriseIT.Application.Features.Employees.Create;
using EnterpriseIT.Application.Features.Employees.Delete;
using EnterpriseIT.Application.Features.Employees.GetAll;
using EnterpriseIT.Application.Features.Employees.GetById;
using EnterpriseIT.Application.Features.Employees.GetForms;
using EnterpriseIT.Application.Features.Employees.Update;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize]
public class EmployeesController(ISender sender) : ControllerBase
{
    [HttpGet("/api/employees")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetEmployeesQuery(), ct);
        return Ok(result.Value);
    }

    [HttpGet("/api/employees/{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var result = await sender.Send(new GetEmployeeByIdQuery(id), ct);
        if (result.IsFailed)
            return NotFound();
        return Ok(result.Value);
    }

    [HttpGet("/api/employees/{id:guid}/forms")]
    public async Task<IActionResult> GetForms(Guid id, CancellationToken ct)
    {
        var result = await sender.Send(new GetEmployeeFormsQuery(id), ct);
        return Ok(result.Value);
    }

    [HttpPost("/api/employees")]
    public async Task<IActionResult> Create([FromBody] CreateEmployeeCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Created($"/api/employees/{result.Value.Id}", result.Value);
    }

    [HttpPut("/api/employees/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateEmployeeBody body, CancellationToken ct)
    {
        var result = await sender.Send(new UpdateEmployeeCommand(
            id,
            body.FirstName, body.LastName, body.MiddleName, body.Suffix,
            body.Phone, body.DateOfBirth, body.Gender, body.MaritalStatus,
            body.Address, body.EmergencyContactName, body.EmergencyContactPhone,
            body.HireDate, body.EmploymentStatus, body.EmploymentType,
            body.DepartmentId, body.PositionId, body.ProfilePhoto), ct);

        if (result.IsFailed)
            return result.Errors[0].Message == "Employee not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return Ok(result.Value);
    }

    [HttpDelete("/api/employees/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var result = await sender.Send(new DeleteEmployeeCommand(id), ct);
        if (result.IsFailed)
            return result.Errors[0].Message == "Employee not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return NoContent();
    }
}

public record UpdateEmployeeBody(
    string FirstName,
    string LastName,
    string? MiddleName,
    string? Suffix,
    string? Phone,
    DateOnly? DateOfBirth,
    string? Gender,
    string? MaritalStatus,
    string? Address,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    DateOnly? HireDate,
    string? EmploymentStatus,
    string? EmploymentType,
    Guid? DepartmentId,
    Guid? PositionId,
    string? ProfilePhoto);
