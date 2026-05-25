using EnterpriseIT.Application.DTOs.Inventory;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Update;

public record UpdateInventoryCommand(Guid Id, string Name, string? Type, string? SerialNumber)
    : IRequest<Result<InventoryDto>>;
