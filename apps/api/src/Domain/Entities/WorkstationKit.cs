namespace EnterpriseIT.Domain.Entities;

/// <summary>What one workstation may have. Other kinds of items, like a UPS, have no limit.</summary>
public static class WorkstationKit
{
    // The app shows the same list: desktop-ui/src/features/inventory/kit.ts
    public static readonly IReadOnlyDictionary<string, int> Limits = new Dictionary<string, int>
    {
        ["monitor"] = 2, ["mouse"] = 1, ["keyboard"] = 1, ["headset"] = 1, ["webcam"] = 1,
    };

    /// <summary>Types are free text ("USB Headset"), so it looks for the word. Without a type the name decides.</summary>
    public static string? KindOf(string? type, string name)
    {
        var text = string.IsNullOrWhiteSpace(type) ? name : type;
        return Limits.Keys.FirstOrDefault(k => text.Contains(k, StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>Null when one more of this kind fits next to the others.</summary>
    public static string? Problem(string? kind, IEnumerable<string?> others, string pc)
    {
        if (kind is null || others.Count(k => k == kind) < Limits[kind]) return null;
        return Limits[kind] == 1 ? $"{pc} already has a {kind}. Detach that one first." : $"{pc} already has {Limits[kind]} {kind}s. Detach one first.";
    }
}
