using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.GetForms;

public class GetEmployeeFormsQueryHandler(IFormRepository repo)
    : IRequestHandler<GetEmployeeFormsQuery, Result<IReadOnlyList<FormDto>>>
{
    public async Task<Result<IReadOnlyList<FormDto>>> Handle(GetEmployeeFormsQuery request, CancellationToken ct)
    {
        var all = await repo.GetAllAsync(ct);
        var dtos = all
            .Where(f => f.EmployeeId == request.EmployeeId)
            .Select(f => f.ToDto())
            .ToList();
        return Result.Ok<IReadOnlyList<FormDto>>(dtos);
    }
}
