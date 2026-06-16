using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.GetAll;

public record GetFormsQuery : IRequest<Result<IReadOnlyList<FormDto>>>;
