using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.GetAll;

public class GetFormsQueryHandler(IFormRepository repo)
    : IRequestHandler<GetFormsQuery, Result<IReadOnlyList<FormDto>>>
{
    public async Task<Result<IReadOnlyList<FormDto>>> Handle(GetFormsQuery request, CancellationToken ct)
    {
        var forms = await repo.GetAllAsync(ct);
        var dtos = forms.Select(f => f.ToDto()).ToList();
        return Result.Ok<IReadOnlyList<FormDto>>(dtos);
    }
}
