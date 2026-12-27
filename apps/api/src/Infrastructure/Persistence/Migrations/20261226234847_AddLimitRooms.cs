using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kijk.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddLimitRooms : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_limits_space_id_resource_id_period",
                table: "limits");

            migrationBuilder.AddColumn<string>(
                name: "room",
                table: "limits",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true,
                collation: "case_insensitive");

            migrationBuilder.CreateIndex(
                name: "ix_limits_space_id_resource_id_period_room",
                table: "limits",
                columns: new[] { "space_id", "resource_id", "period", "room" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_limits_space_id_resource_id_period_room",
                table: "limits");

            migrationBuilder.DropColumn(
                name: "room",
                table: "limits");

            migrationBuilder.CreateIndex(
                name: "ix_limits_space_id_resource_id_period",
                table: "limits",
                columns: new[] { "space_id", "resource_id", "period" },
                unique: true);
        }
    }
}
