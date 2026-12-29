using Kijk.Application.Todos.Shared;

namespace Kijk.Application.Todos.Create;

/// <summary>Validates requests for new todos.</summary>
public sealed class CreateTodoValidator : TodoRequestValidator<CreateTodoRequest>;