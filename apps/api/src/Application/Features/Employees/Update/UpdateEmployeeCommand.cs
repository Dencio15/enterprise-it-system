using EnterpriseIT.Application.DTOs.Employees;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Update;

public record UpdateEmployeeCommand(
    Guid Id,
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
    string? ProfilePhoto)
    : IRequest<Result<EmployeeDto>>;
