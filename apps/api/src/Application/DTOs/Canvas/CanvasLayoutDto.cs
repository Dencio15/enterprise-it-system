namespace EnterpriseIT.Application.DTOs.Canvas;

public record CanvasLayoutDto(
    Guid Id,
    string Department,
    int Floor,
    string LayoutJson,
    DateTimeOffset UpdatedAt);
