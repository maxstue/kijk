using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kijk.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddMeters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "meter_id",
                table: "consumptions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "meters",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true, collation: "case_insensitive"),
                    room = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true, collation: "case_insensitive"),
                    is_archived = table.Column<bool>(type: "boolean", nullable: false),
                    space_id = table.Column<Guid>(type: "uuid", nullable: false),
                    resource_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_meters", x => x.id);
                    table.UniqueConstraint("ak_meters_id_space_id_resource_id", x => new { x.id, x.space_id, x.resource_id });
                    table.ForeignKey(
                        name: "fk_meters_resources_resource_id",
                        column: x => x.resource_id,
                        principalTable: "resources",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_meters_spaces_space_id",
                        column: x => x.space_id,
                        principalTable: "spaces",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            // The entries of a resource formed one timeline per space so far, so they become the entries of one meter
            // without a name. The timestamp trigger is off meanwhile, because this is not a change made by a user.
            migrationBuilder.Sql("""
                INSERT INTO meters (id, space_id, resource_id, is_archived)
                SELECT gen_random_uuid(), space_id, resource_id, false
                FROM consumptions
                GROUP BY space_id, resource_id;

                ALTER TABLE consumptions DISABLE TRIGGER "UpdateTimestamp";

                UPDATE consumptions
                SET meter_id = meters.id
                FROM meters
                WHERE meters.space_id = consumptions.space_id AND meters.resource_id = consumptions.resource_id;

                ALTER TABLE consumptions ENABLE TRIGGER "UpdateTimestamp";

                CREATE TRIGGER "UpdateTimestamp"
                    BEFORE UPDATE ON meters
                    FOR EACH ROW
                EXECUTE FUNCTION "Update_DateTime_Function"();
                """);

            migrationBuilder.AlterColumn<Guid>(
                name: "meter_id",
                table: "consumptions",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_consumptions_meter_id_space_id_resource_id",
                table: "consumptions",
                columns: new[] { "meter_id", "space_id", "resource_id" });

            migrationBuilder.CreateIndex(
                name: "ix_meters_resource_id",
                table: "meters",
                column: "resource_id");

            migrationBuilder.CreateIndex(
                name: "ix_meters_space_id_resource_id_room_name",
                table: "meters",
                columns: new[] { "space_id", "resource_id", "room", "name" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.AddForeignKey(
                name: "fk_consumptions_meters_meter_id_space_id_resource_id",
                table: "consumptions",
                columns: new[] { "meter_id", "space_id", "resource_id" },
                principalTable: "meters",
                principalColumns: new[] { "id", "space_id", "resource_id" },
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_consumptions_meters_meter_id_space_id_resource_id",
                table: "consumptions");

            migrationBuilder.DropTable(
                name: "meters");

            migrationBuilder.DropIndex(
                name: "ix_consumptions_meter_id_space_id_resource_id",
                table: "consumptions");

            migrationBuilder.DropColumn(
                name: "meter_id",
                table: "consumptions");
        }
    }
}
