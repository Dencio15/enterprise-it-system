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
    public void ResetKey() => MachineToken = ResetPrefix + Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");

    public void RegisterAgain(string hostname, string? ip, string? os, string? cpu, int? ramMb, string machineToken)
    {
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
