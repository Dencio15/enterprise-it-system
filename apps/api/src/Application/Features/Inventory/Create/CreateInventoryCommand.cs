using EnterpriseIT.Application.DTOs.Inventory;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Create;

public record CreateInventoryCommand(string Name, string? Type, string? SerialNumber)
    : IRequest<Result<InventoryDto>>;
