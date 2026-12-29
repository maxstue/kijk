using Kijk.Application.Todos.Shared;

namespace Kijk.Application.Todos.Update;

/// <summary>Validates requests for changed todos.</summary>
public sealed class UpdateTodoValidator : TodoRequestValidator<UpdateTodoRequest>;