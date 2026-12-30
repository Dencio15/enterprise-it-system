using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Application.Features.Employees.Create;
using EnterpriseIT.Application.Features.Employees.Delete;
using EnterpriseIT.Application.Features.Employees.GetAll;
using EnterpriseIT.Application.Features.Employees.Update;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnterpriseIT.Api.Controllers;

[ApiController]
[Authorize(Roles = Roles.PeopleReaders)]
public class EmployeesController(ISender sender) : ControllerBase
{
    [HttpGet("/api/employees")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var result = await sender.Send(new GetEmployeesQuery(), ct);
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.PeopleEditors)]
    [HttpPost("/api/employees")]
    public async Task<IActionResult> Create([FromBody] CreateEmployeeCommand command, CancellationToken ct)
    {
        var result = await sender.Send(command, ct);
        if (result.IsFailed)
            return BadRequest(new { error = result.Errors[0].Message });
        return Created($"/api/employees/{result.Value.Id}", result.Value);
    }

    [Authorize(Roles = Roles.PeopleEditors)]
    [HttpPut("/api/employees/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateEmployeeBody body, CancellationToken ct)
    {
        var result = await sender.Send(new UpdateEmployeeCommand(
            id,
            body.FirstName, body.LastName, body.Email,
            body.Role, body.Status, body.Position, body.Department,
            body.SalaryType, body.SalaryRate, body.CommissionRate,
            body.HireDate, body.TerminationDate, body.Notes, body.IsActive), ct);

        if (result.IsFailed)
            return result.Errors[0].Message == "Employee not found." ? NotFound() : BadRequest(new { error = result.Errors[0].Message });
        return Ok(result.Value);
    }

    [Authorize(Roles = Roles.PeopleEditors)]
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
    string Email,
    string? Role,
    string? Status,
    string? Position,
    string? Department,
    string? SalaryType,
    decimal? SalaryRate,
    decimal? CommissionRate,
    DateOnly? HireDate,
    DateOnly? TerminationDate,
    string? Notes,
    bool IsActive);
