using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.UserSettings.Get;

public record GetUserSettingsQuery(Guid UserId) : IRequest<Result<UserSettingsDto>>;
