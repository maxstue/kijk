using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Kijk.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTodos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "todos",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    space_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    starts_on = table.Column<DateOnly>(type: "date", nullable: false),
                    due_on = table.Column<DateOnly>(type: "date", nullable: true),
                    repeat_interval = table.Column<int>(type: "integer", nullable: true),
                    repeat_unit = table.Column<int>(type: "integer", nullable: true),
                    next_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_todos", x => x.id);
                    table.ForeignKey(
                        name: "fk_todos_spaces_space_id",
                        column: x => x.space_id,
                        principalTable: "spaces",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_todos_users_next_user_id",
                        column: x => x.next_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "todo_assignees",
                columns: table => new
                {
                    todo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_todo_assignees", x => new { x.todo_id, x.user_id });
                    table.ForeignKey(
                        name: "fk_todo_assignees_todos_todo_id",
                        column: x => x.todo_id,
                        principalTable: "todos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_todo_assignees_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "todo_completions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    todo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    due_on = table.Column<DateOnly>(type: "date", nullable: false),
                    completed_on = table.Column<DateOnly>(type: "date", nullable: false),
                    completed_by_id = table.Column<Guid>(type: "uuid", nullable: true),
                    assignee_id = table.Column<Guid>(type: "uuid", nullable: true),
                    is_skipped = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_todo_completions", x => x.id);
                    table.ForeignKey(
                        name: "fk_todo_completions_todos_todo_id",
                        column: x => x.todo_id,
                        principalTable: "todos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_todo_completions_users_assignee_id",
                        column: x => x.assignee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_todo_completions_users_completed_by_id",
                        column: x => x.completed_by_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "permissions",
                columns: new[] { "id", "created_at", "deleted_at", "name", "updated_at" },
                values: new object[,]
                {
                    { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"), new DateTime(2026, 10, 1, 0, 0, 0, 0, DateTimeKind.Utc), null, "todos:view", null },
                    { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a1a"), new DateTime(2026, 10, 1, 0, 0, 0, 0, DateTimeKind.Utc), null, "todos:manage", null }
                });

            migrationBuilder.InsertData(
                table: "roles_permissions",
                columns: new[] { "permissions_id", "roles_id" },
                values: new object[,]
                {
                    { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"), new Guid("0195624d-3c82-73e8-bb7b-b3fac043f2cb") },
                    { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"), new Guid("0195624d-5bd9-754c-a92b-5e0e82e1ede1") },
                    { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"), new Guid("3e42fa02-77ac-4bb9-a9a8-d031a3b8ea75") },
                    { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a1a"), new Guid("0195624d-3c82-73e8-bb7b-b3fac043f2cb") },
                    { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a1a"), new Guid("0195624d-5bd9-754c-a92b-5e0e82e1ede1") }
                });

            migrationBuilder.CreateIndex(
                name: "ix_todo_assignees_user_id",
                table: "todo_assignees",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_todo_completions_assignee_id",
                table: "todo_completions",
                column: "assignee_id");

            migrationBuilder.CreateIndex(
                name: "ix_todo_completions_completed_by_id",
                table: "todo_completions",
                column: "completed_by_id");

            migrationBuilder.CreateIndex(
                name: "ix_todo_completions_todo_id_completed_on",
                table: "todo_completions",
                columns: new[] { "todo_id", "completed_on" });

            migrationBuilder.CreateIndex(
                name: "ix_todos_next_user_id",
                table: "todos",
                column: "next_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_todos_space_id_due_on",
                table: "todos",
                columns: new[] { "space_id", "due_on" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "todo_assignees");

            migrationBuilder.DropTable(
                name: "todo_completions");

            migrationBuilder.DropTable(
                name: "todos");

            migrationBuilder.DeleteData(
                table: "roles_permissions",
                keyColumns: new[] { "permissions_id", "roles_id" },
                keyValues: new object[] { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"), new Guid("0195624d-3c82-73e8-bb7b-b3fac043f2cb") });

            migrationBuilder.DeleteData(
                table: "roles_permissions",
                keyColumns: new[] { "permissions_id", "roles_id" },
                keyValues: new object[] { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"), new Guid("0195624d-5bd9-754c-a92b-5e0e82e1ede1") });

            migrationBuilder.DeleteData(
                table: "roles_permissions",
                keyColumns: new[] { "permissions_id", "roles_id" },
                keyValues: new object[] { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"), new Guid("3e42fa02-77ac-4bb9-a9a8-d031a3b8ea75") });

            migrationBuilder.DeleteData(
                table: "roles_permissions",
                keyColumns: new[] { "permissions_id", "roles_id" },
                keyValues: new object[] { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a1a"), new Guid("0195624d-3c82-73e8-bb7b-b3fac043f2cb") });

            migrationBuilder.DeleteData(
                table: "roles_permissions",
                keyColumns: new[] { "permissions_id", "roles_id" },
                keyValues: new object[] { new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a1a"), new Guid("0195624d-5bd9-754c-a92b-5e0e82e1ede1") });

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "id",
                keyValue: new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a19"));

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "id",
                keyValue: new Guid("b3f0d6a2-6c1e-4f57-9a0d-2e8c4b7f1a1a"));
        }
    }
}
