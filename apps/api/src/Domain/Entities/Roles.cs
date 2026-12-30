namespace EnterpriseIT.Domain.Entities;

/// <summary>The lists are for [Authorize(Roles = ...)]. User accounts and the audit log are for Admin alone.</summary>
public static class Roles
{
    /// <summary>Everything.</summary>
    public const string Admin = "Admin";
    /// <summary>Employees, with their pay, and nothing else.</summary>
    public const string HR = "HR";
    public const string ITStaff = "ITStaff";
    public const string Viewer = "Viewer";
    /// <summary>A person on the phones. Only their own tickets, nothing else.</summary>
    public const string Agent = "Agent";

    /// <summary>PCs, floor plans, tasks, inventory and forms.</summary>
    public const string ItReaders = Admin + "," + ITStaff + "," + Viewer;
    public const string Editors = Admin + "," + ITStaff;

    public const string TicketReaders = ItReaders + "," + Agent;
    public const string TicketWriters = Editors + "," + Agent;

    public const string PeopleReaders = PeopleEditors + "," + Viewer;
    public const string PeopleEditors = Admin + "," + HR + "," + ITStaff;

    public static bool IsValid(string? role) => role is Admin or HR or ITStaff or Viewer or Agent;
}
