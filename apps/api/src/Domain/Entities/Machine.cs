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
    public string? Notes { get; private set; }
    public List<string> Tags { get; private set; } = [];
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

    public void MarkOffline() => Status = MachineStatus.Offline;

    public void RecordHeartbeat()
    {
        LastSeenAt = DateTimeOffset.UtcNow;
        if (Status != MachineStatus.Online) Status = MachineStatus.Online;
    }

    public void AssignEmployee(Guid employeeId) => AssignedEmployeeId = employeeId;
    public void UnassignEmployee() => AssignedEmployeeId = null;

    public void UpdateNotesAndTags(string? notes, List<string>? tags)
    {
        Notes = notes?.Trim();
        Tags = tags ?? [];
    }
}
