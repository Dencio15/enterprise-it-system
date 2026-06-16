using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.DTOs.Forms;

internal static class FormMapper
{
    internal static FormDto ToDto(this Form f) => new(
        f.Id, f.Type, f.Title, f.Status, f.Payload,
        f.EmployeeId, f.Employee?.Name,
        f.CreatedBy, f.ApprovalNote, f.ApprovedByName,
        f.RequestedAt, f.DecidedAt, f.CompletedAt,
        f.CreatedAt, f.UpdatedAt);
}
