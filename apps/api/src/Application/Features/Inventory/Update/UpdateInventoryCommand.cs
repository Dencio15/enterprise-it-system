using EnterpriseIT.Application.DTOs.Inventory;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Update;

public record UpdateInventoryCommand(
    Guid Id,
    string Name,
    string? Type,
    string? SerialNumber,
    string? Status,
    string? Condition,
    string? Vendor,
    decimal? PurchasePrice,
    DateOnly? PurchaseDate,
    DateOnly? WarrantyExpiresAt,
    string? Notes,
    Guid? AssignedMachineId,
    Guid? AssignedEmployeeId)
    : IRequest<Result<InventoryDto>>;
