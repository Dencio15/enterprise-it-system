using System.Text.Json.Serialization;

namespace EnterpriseIT.Api.WebSockets;

public class AgentMessage
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = default!;

    // startup
    [JsonPropertyName("mac")]     public string? Mac     { get; set; }
    [JsonPropertyName("hostname")]public string? Hostname { get; set; }
    [JsonPropertyName("os")]      public string? Os       { get; set; }
    [JsonPropertyName("cpu")]     public string? Cpu      { get; set; }
    [JsonPropertyName("ram")]     public int?    Ram      { get; set; }
    [JsonPropertyName("ip")]      public string? Ip       { get; set; }

    // metrics
    [JsonPropertyName("machineId")] public string? MachineId { get; set; }
    [JsonPropertyName("cpuPct")]    public short?  CpuPct    { get; set; }
    [JsonPropertyName("ramPct")]    public short?  RamPct    { get; set; }
    [JsonPropertyName("diskGb")]    public short?  DiskGb    { get; set; }
    [JsonPropertyName("diskFreePct")] public short? DiskFreePct { get; set; }
    [JsonPropertyName("netUp")]     public int?    NetUp     { get; set; }
    [JsonPropertyName("netDown")]   public int?    NetDown   { get; set; }

    // remoteAnswer, remoteEnded
    [JsonPropertyName("sessionId")] public Guid?   SessionId { get; set; }
    [JsonPropertyName("allowed")]   public bool    Allowed   { get; set; }
    [JsonPropertyName("reason")]    public string? Reason    { get; set; }

    // taskResult
    [JsonPropertyName("taskId")] public string? TaskId { get; set; }
    [JsonPropertyName("status")] public string? Status { get; set; }
    [JsonPropertyName("output")] public string? Output { get; set; }
}
