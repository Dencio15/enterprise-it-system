using EnterpriseIT.Domain.Enums;

namespace EnterpriseIT.Domain.Entities;

public class Machine
{
    public Guid Id { get; private set; }
    public string Hostname { get; private set; } = default!;
    public string MacAddress { get; private set; } = default!;
    public string? IpAddress { get; private set; }
    public string? Os { get; private set; }
    public string? Cpu { get; private set; }
    public int? RamMb { get; private set; }
    public MachineStatus Status { get; private set; }
    public string MachineToken { get; private set; } = default!;
    public Guid? AssignedEmployeeId { get; private set; }
    public ContainerType ContainerType { get; private set; }
    public DateTimeOffset RegisteredAt { get; private set; }
    public DateTimeOffset? LastSeenAt { get; private set; }

    public Employee? AssignedEmployee { get; private set; }

    private Machine() { }

    public static Machine Register(string hostname, string macAddress, string? ip,
        string? os, string? cpu, int? ramMb, string machineToken)
    {
        return new Machine
        {
            Id = Guid.NewGuid(),
            Hostname = hostname,
            MacAddress = macAddress,
            IpAddress = ip,
            Os = os,
            Cpu = cpu,
            RamMb = ramMb,
            Status = MachineStatus.Pending,
            MachineToken = machineToken,
            ContainerType = ContainerType.OneToOne,
            RegisteredAt = DateTimeOffset.UtcNow
        };
    }

    public static string? NormalizeMac(string? raw)
    {
        var value = raw?.Trim();
        if (value == null || !System.Text.RegularExpressions.Regex.IsMatch(value,
            @"^(?:[0-9a-fA-F]{12}|[0-9a-fA-F]{2}([:-])(?:[0-9a-fA-F]{2}\1){4}[0-9a-fA-F]{2})$")) return null;
        var hex = value.Replace("-", "").Replace(":", "").ToUpperInvariant();
        if (hex is not { Length: 12 } || !hex.All(char.IsAsciiHexDigit) || hex == "000000000000" ||
            (Convert.ToByte(hex[..2], 16) & 1) != 0) return null;
        return string.Join(":", Enumerable.Range(0, 6).Select(i => hex.Substring(i * 2, 2)));
    }

    public static bool ValidInventory(string? hostname, string? os, string? cpu, int? ram, string? ip) =>
        !string.IsNullOrWhiteSpace(hostname) && hostname.Length <= 255 && os is not { Length: > 255 } &&
        cpu is not { Length: > 255 } && ram is not <= 0 &&
        (ip == null || (ip.Length <= 45 && System.Net.IPAddress.TryParse(ip, out _)));

    public void RecordStartup(string? hostname, string? os, string? cpu, int? ram, string? ip)
    {
        if (!string.IsNullOrWhiteSpace(hostname)) Hostname = hostname.Trim();
        if (!string.IsNullOrWhiteSpace(os)) Os = os;
        if (!string.IsNullOrWhiteSpace(cpu)) Cpu = cpu;
        if (ram.HasValue) RamMb = ram;
        MarkOnline(ip);
    }

    public void MarkOnline(string? ip = null)
    {
        Status = MachineStatus.Online;
        LastSeenAt = DateTimeOffset.UtcNow;
        if (ip is not null) IpAddress = ip;
    }

    private const string ResetPrefix = "reset:";

    /// <summary>True after an admin allowed this PC to register again.</summary>
    public bool CanRegisterAgain => MachineToken.StartsWith(ResetPrefix);

    /// <summary>Makes the old key useless and lets the PC register once more. The random part keeps the value unguessable.</summary>
    public void ResetKey()
    {
        MachineToken = ResetPrefix + Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");
        MarkOffline();
    }

    public void RegisterAgain(string hostname, string? ip, string? os, string? cpu, int? ramMb, string machineToken)
    {
        Status = MachineStatus.Pending;
        Hostname = hostname;
        IpAddress = ip;
        Os = os;
        Cpu = cpu;
        RamMb = ramMb;
        MachineToken = machineToken;
    }

    public void MarkOffline() => Status = MachineStatus.Offline;

    public void RecordHeartbeat()
    {
        LastSeenAt = DateTimeOffset.UtcNow;
        if (Status != MachineStatus.Online) Status = MachineStatus.Online;
    }

    public void AssignEmployee(Guid employeeId) => AssignedEmployeeId = employeeId;
    public void UnassignEmployee() => AssignedEmployeeId = null;
}
