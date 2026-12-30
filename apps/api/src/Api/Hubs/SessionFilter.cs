using EnterpriseIT.Api.Services;
using Microsoft.AspNetCore.SignalR;

namespace EnterpriseIT.Api.Hubs;

// SignalR authenticates the handshake only. Guard invocations and terminate passive subscriptions too.
public sealed class SessionFilter(IServiceScopeFactory scopes, ILogger<SessionFilter> logger) : IHubFilter
{
    private async Task<bool> Valid(HubCallerContext context)
    {
        if (LoginSessions.SessionId(context.User) is not Guid id) return false;
        await using var scope = scopes.CreateAsyncScope();
        var state = await scope.ServiceProvider.GetRequiredService<LoginSessions>().ReadAsync(id, context.ConnectionAborted);
        return state != null && context.User!.IsInRole(state.Role);
    }

    public async ValueTask<object?> InvokeMethodAsync(HubInvocationContext call, Func<HubInvocationContext, ValueTask<object?>> next)
    {
        if (!await Valid(call.Context))
        {
            call.Context.Abort();
            throw new HubException("Session ended.");
        }
        return await next(call);
    }

    public async Task OnConnectedAsync(HubLifetimeContext connection, Func<HubLifetimeContext, Task> next)
    {
        await next(connection);
        _ = MonitorAsync(connection.Context);
    }

    private async Task MonitorAsync(HubCallerContext context)
    {
        try
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(10));
            while (await timer.WaitForNextTickAsync(context.ConnectionAborted))
                if (!await Valid(context)) break;
        }
        catch (OperationCanceledException) when (context.ConnectionAborted.IsCancellationRequested) { return; }
        catch (Exception e) { logger.LogWarning(e, "Closing connection after session validation failed"); }
        context.Abort();
    }
}
