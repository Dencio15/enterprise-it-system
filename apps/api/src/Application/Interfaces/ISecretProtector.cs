namespace EnterpriseIT.Application.Interfaces;

/// <summary>Encrypts secrets that must be stored but also read back, such as mail app passwords.</summary>
public interface ISecretProtector
{
    string? Protect(string? secret);
    /// <summary>Null when the value cannot be decrypted, for example after the server's keys were lost.</summary>
    string? Reveal(string? stored);
}
