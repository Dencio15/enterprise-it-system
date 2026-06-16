using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.GetPdf;

public record GetFormPdfQuery(Guid FormId) : IRequest<Result<byte[]>>;
