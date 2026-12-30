using EnterpriseIT.Application.Features.Remote;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace EnterpriseIT.Api.Hubs;

[Authorize(Roles = Roles.ItReaders)]
public class MachineHub(ISender sender, IRemoteSessions remote, IAgentNotifier agents) : Hub
{
    public async Task SubscribeToMachine(string machineId) =>
        await Groups.AddToGroupAsync(Context.ConnectionId, $"machine-{machineId}");

    public async Task UnsubscribeFromMachine(string machineId) =>
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"machine-{machineId}");

    /// <summary>Asks the PC for one more picture. The app does this after showing the last one, so a slow network never builds a queue.</summary>
    [Authorize(Roles = Roles.Editors)]
    public async Task RemoteNext(Guid machineId)
    {
        if (MySession(machineId) is { } s)
            await agents.SendAsync(machineId, new { type = "remoteNext", sessionId = s.Id });
    }

    [Authorize(Roles = Roles.Editors)]
    public async Task RemoteInput(Guid machineId, RemoteInputEvent[] events)
    {
        if (MySession(machineId) is { Control: true } s)
            await agents.SendAsync(machineId, new { type = "remoteInput", sessionId = s.Id, events });
    }

    public Task RemoteEnd(Guid sessionId) =>
        sender.Send(new EndRemoteCommand("You ended it.", SessionId: sessionId, ConnectionId: Context.ConnectionId));

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        await sender.Send(new EndRemoteCommand("The app was closed or lost its connection.", ConnectionId: Context.ConnectionId));
        await base.OnDisconnectedAsync(exception);
    }

    private RemoteSession? MySession(Guid machineId) =>
        remote.ForMachine(machineId) is { AllowedAt: not null } s && s.ConnectionId == Context.ConnectionId ? s : null;
}

/// <summary>Kind is move, down, up, wheel or key. X and Y go from 0 to 1 across the screen.</summary>
public record RemoteInputEvent(string Kind, double? X, double? Y, int? Button, double? Delta, string? Code, bool? Down);
