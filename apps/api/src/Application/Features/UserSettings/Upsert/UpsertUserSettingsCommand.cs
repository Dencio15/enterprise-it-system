using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.UserSettings.Upsert;

public record UpsertUserSettingsCommand(Guid UserId, string? GmailSender, string? GmailAppPass)
    : IRequest<Result<UserSettingsDto>>;
