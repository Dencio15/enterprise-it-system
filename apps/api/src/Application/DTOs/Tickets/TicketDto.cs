namespace EnterpriseIT.Application.DTOs.Tickets;

public record TicketDto(
    Guid Id, int Number, string Title, string? Details, string Category, bool Urgent, string Status, string? Resolution,
    string CreatedByName, string? AssignedToName, Guid? MachineId, string? MachineHostname, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

public record PagedTicketsDto(IReadOnlyList<TicketDto> Items, int Total);
