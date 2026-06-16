using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.UserSettings.Get;

public class GetUserSettingsQueryHandler(IUserSettingsRepository repo)
    : IRequestHandler<GetUserSettingsQuery, Result<UserSettingsDto>>
{
    public async Task<Result<UserSettingsDto>> Handle(GetUserSettingsQuery request, CancellationToken ct)
    {
        var settings = await repo.GetByUserIdAsync(request.UserId, ct);
        if (settings is null)
            return Result.Ok(new UserSettingsDto(null, false));
        return Result.Ok(new UserSettingsDto(settings.GmailSender, !string.IsNullOrEmpty(settings.GmailAppPass)));
    }
}
