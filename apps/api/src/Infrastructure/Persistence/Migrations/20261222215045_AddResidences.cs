using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kijk.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddResidences : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "residence_id",
                table: "consumptions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "residences",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    start_date = table.Column<DateOnly>(type: "date", nullable: true),
                    end_date = table.Column<DateOnly>(type: "date", nullable: true),
                    space_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_residences", x => x.id);
                    table.UniqueConstraint("ak_residences_id_space_id", x => new { x.id, x.space_id });
                    table.CheckConstraint("ck_residences_period", "end_date >= start_date");
                    table.ForeignKey(
                        name: "fk_residences_spaces_space_id",
                        column: x => x.space_id,
                        principalTable: "spaces",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_consumptions_residence_id_space_id",
                table: "consumptions",
                columns: new[] { "residence_id", "space_id" });

            migrationBuilder.CreateIndex(
                name: "ix_residences_space_id",
                table: "residences",
                column: "space_id");

            migrationBuilder.AddForeignKey(
                name: "fk_consumptions_residences_residence_id_space_id",
                table: "consumptions",
                columns: new[] { "residence_id", "space_id" },
                principalTable: "residences",
                principalColumns: new[] { "id", "space_id" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.Sql("""
                CREATE TRIGGER "UpdateTimestamp"
                    BEFORE UPDATE ON residences
                    FOR EACH ROW
                EXECUTE FUNCTION "Update_DateTime_Function"();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_consumptions_residences_residence_id_space_id",
                table: "consumptions");

            migrationBuilder.DropTable(
                name: "residences");

            migrationBuilder.DropIndex(
                name: "ix_consumptions_residence_id_space_id",
                table: "consumptions");

            migrationBuilder.DropColumn(
                name: "residence_id",
                table: "consumptions");
        }
    }
}
