using EnterpriseIT.Application.DTOs.Inventory;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.GetAll;

public record GetInventoryQuery : IRequest<Result<IReadOnlyList<InventoryDto>>>;
