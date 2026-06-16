using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;
using UserSettingsEntity = EnterpriseIT.Domain.Entities.UserSettings;

namespace EnterpriseIT.Application.Features.UserSettings.Upsert;

public class UpsertUserSettingsCommandHandler(IUserSettingsRepository repo)
    : IRequestHandler<UpsertUserSettingsCommand, Result<UserSettingsDto>>
{
    public async Task<Result<UserSettingsDto>> Handle(UpsertUserSettingsCommand request, CancellationToken ct)
    {
        var existing = await repo.GetByUserIdAsync(request.UserId, ct);
        if (existing is null)
        {
            var settings = UserSettingsEntity.Create(request.UserId, request.GmailSender, request.GmailAppPass);
            await repo.AddAsync(settings, ct);
            await repo.SaveChangesAsync(ct);
            return Result.Ok(new UserSettingsDto(settings.GmailSender, !string.IsNullOrEmpty(settings.GmailAppPass)));
        }

        existing.Update(request.GmailSender, request.GmailAppPass);
        await repo.SaveChangesAsync(ct);
        return Result.Ok(new UserSettingsDto(existing.GmailSender, !string.IsNullOrEmpty(existing.GmailAppPass)));
    }
}
