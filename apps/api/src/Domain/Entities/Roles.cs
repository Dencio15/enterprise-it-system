namespace EnterpriseIT.Domain.Entities;

public static class Roles
{
    public const string Admin = "Admin";
    public const string ITStaff = "ITStaff";
    public const string Viewer = "Viewer";
    /// <summary>For [Authorize(Roles = ...)]: everyone who may change IT data.</summary>
    public const string Editors = Admin + "," + ITStaff;

    public static bool IsValid(string? role) => role is Admin or ITStaff or Viewer;
}
