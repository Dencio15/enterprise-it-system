using EnterpriseIT.Application.DTOs.Departments;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Departments.GetAll;

public class GetDepartmentsQueryHandler(IDepartmentRepository repo)
    : IRequestHandler<GetDepartmentsQuery, Result<IReadOnlyList<DepartmentDto>>>
{
    public async Task<Result<IReadOnlyList<DepartmentDto>>> Handle(GetDepartmentsQuery _, CancellationToken ct)
    {
        var departments = await repo.GetAllAsync(ct);
        return Result.Ok<IReadOnlyList<DepartmentDto>>(
            departments.Select(d => new DepartmentDto(d.Id, d.Name)).ToList());
    }
}
