namespace EnterpriseIT.Application.DTOs.Tasks;

public record PagedTasksDto(IReadOnlyList<TaskDto> Items, int Total);
