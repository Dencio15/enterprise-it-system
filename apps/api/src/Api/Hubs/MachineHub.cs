using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace EnterpriseIT.Api.Hubs;

[Authorize]
public class MachineHub : Hub
{
    public async Task SubscribeToMachine(string machineId) =>
        await Groups.AddToGroupAsync(Context.ConnectionId, $"machine-{machineId}");

    public async Task UnsubscribeFromMachine(string machineId) =>
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"machine-{machineId}");
}
