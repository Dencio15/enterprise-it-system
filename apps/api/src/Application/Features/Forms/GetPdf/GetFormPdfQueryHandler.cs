using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.GetPdf;

public class GetFormPdfQueryHandler(IFormRepository formRepo, IPdfService pdfService)
    : IRequestHandler<GetFormPdfQuery, Result<byte[]>>
{
    public async Task<Result<byte[]>> Handle(GetFormPdfQuery request, CancellationToken ct)
    {
        var form = await formRepo.GetByIdWithEmployeeAsync(request.FormId, ct);
        if (form is null) return Result.Fail<byte[]>("Form not found.");

        var bytes = pdfService.GenerateFormPdf(form);
        return Result.Ok(bytes);
    }
}
