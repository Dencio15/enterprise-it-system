namespace EnterpriseIT.Application.Features.Forms;

/// <summary>The "Forms" section of appsettings.json.</summary>
public class FormApprovalOptions
{
    public string ApproverEmail { get; set; } = "";
    /// <summary>Signature on forms approved by email. Empty means no signature.</summary>
    public string? ApproverName { get; set; }
    /// <summary>Address of this server as the approver's computer or phone can reach it.</summary>
    public string PublicUrl { get; set; } = "http://localhost:5064";
}
