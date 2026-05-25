using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Delete;

public record DeleteInventoryCommand(Guid Id) : IRequest<Result>;
