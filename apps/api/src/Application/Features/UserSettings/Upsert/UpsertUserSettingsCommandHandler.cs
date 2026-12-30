using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;
using UserSettingsEntity = EnterpriseIT.Domain.Entities.UserSettings;

namespace EnterpriseIT.Application.Features.UserSettings.Upsert;

public class UpsertUserSettingsCommandHandler(IUserSettingsRepository repo, ISecretProtector protector, IAuditService audit)
    : IRequestHandler<UpsertUserSettingsCommand, Result<UserSettingsDto>>
{
    public async Task<Result<UserSettingsDto>> Handle(UpsertUserSettingsCommand request, CancellationToken ct)
    {
        var existing = await repo.GetByUserIdAsync(request.UserId, ct);
        if (existing is null)
        {
            var settings = UserSettingsEntity.Create(request.UserId, request.GmailSender, protector.Protect(request.GmailAppPass));
            await repo.AddAsync(settings, ct);
            await repo.SaveChangesAsync(ct);
            await audit.LogAsync("Settings.Updated", "UserSettings", request.UserId, ct: ct);
            return Result.Ok(new UserSettingsDto(settings.GmailSender, !string.IsNullOrEmpty(settings.GmailAppPass)));
        }

        // The app never gets the password back, so an empty field means "keep it"
        existing.Update(request.GmailSender, string.IsNullOrEmpty(request.GmailAppPass)
            ? protector.Protect(protector.Reveal(existing.GmailAppPass))
            : protector.Protect(request.GmailAppPass));
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Settings.Updated", "UserSettings", request.UserId, ct: ct);
        return Result.Ok(new UserSettingsDto(existing.GmailSender, !string.IsNullOrEmpty(existing.GmailAppPass)));
    }
}
