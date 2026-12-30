using System.Security.Cryptography;
using EnterpriseIT.Application.Interfaces;
using Microsoft.AspNetCore.DataProtection;

namespace EnterpriseIT.Api.Services;

public class SecretProtector(IDataProtectionProvider provider, ILogger<SecretProtector> logger) : ISecretProtector
{
    private const string Prefix = "enc:";
    private readonly IDataProtector _protector = provider.CreateProtector("UserSettings.Secrets");

    public string? Protect(string? secret) =>
        string.IsNullOrEmpty(secret) ? null : Prefix + _protector.Protect(secret);

    public string? Reveal(string? stored)
    {
        // Values saved before encryption existed have no prefix; they are encrypted on the next save
        if (string.IsNullOrEmpty(stored) || !stored.StartsWith(Prefix)) return stored;
        try { return _protector.Unprotect(stored[Prefix.Length..]); }
        catch (CryptographicException ex)
        {
            logger.LogError(ex, "A stored secret could not be decrypted. The user has to enter it again.");
            return null;
        }
    }
}
