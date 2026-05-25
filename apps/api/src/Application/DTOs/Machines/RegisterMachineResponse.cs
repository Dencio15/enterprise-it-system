namespace EnterpriseIT.Application.DTOs.Machines;

public record RegisterMachineResponse(Guid MachineId, string MachineToken, bool IsNew);
