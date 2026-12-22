using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kijk.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddResidencesAndMeterSeries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_limits_space_id_resource_id_period",
                table: "limits");

            migrationBuilder.AddColumn<Guid>(
                name: "residence_id",
                table: "limits",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "meter_series_id",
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
                    closed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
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

            migrationBuilder.CreateTable(
                name: "meter_series",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    is_default = table.Column<bool>(type: "boolean", nullable: false),
                    closed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    space_id = table.Column<Guid>(type: "uuid", nullable: false),
                    resource_id = table.Column<Guid>(type: "uuid", nullable: false),
                    residence_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_meter_series", x => x.id);
                    table.UniqueConstraint("ak_meter_series_id_space_id_resource_id", x => new { x.id, x.space_id, x.resource_id });
                    table.ForeignKey(
                        name: "fk_meter_series_residences_residence_id_space_id",
                        columns: x => new { x.residence_id, x.space_id },
                        principalTable: "residences",
                        principalColumns: new[] { "id", "space_id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_meter_series_resources_resource_id",
                        column: x => x.resource_id,
                        principalTable: "resources",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_meter_series_spaces_space_id",
                        column: x => x.space_id,
                        principalTable: "spaces",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            // Existing entries of a resource form one timeline per space, so they become one default series. It has no
            // residence: where and since when it was measured is unknown. Existing limits keep covering the whole space.
            // The timestamp trigger is off meanwhile, because the assignment is not a change made by a user.
            migrationBuilder.Sql("""
                INSERT INTO meter_series (id, space_id, resource_id, is_default)
                SELECT gen_random_uuid(), space_id, resource_id, true
                FROM consumptions
                GROUP BY space_id, resource_id;

                ALTER TABLE consumptions DISABLE TRIGGER "UpdateTimestamp";

                UPDATE consumptions
                SET meter_series_id = meter_series.id
                FROM meter_series
                WHERE meter_series.space_id = consumptions.space_id AND meter_series.resource_id = consumptions.resource_id;

                ALTER TABLE consumptions ENABLE TRIGGER "UpdateTimestamp";

                CREATE TRIGGER "UpdateTimestamp"
                    BEFORE UPDATE ON residences
                    FOR EACH ROW
                EXECUTE FUNCTION "Update_DateTime_Function"();

                CREATE TRIGGER "UpdateTimestamp"
                    BEFORE UPDATE ON meter_series
                    FOR EACH ROW
                EXECUTE FUNCTION "Update_DateTime_Function"();

                CREATE FUNCTION check_meter_series_resource() RETURNS TRIGGER
                    LANGUAGE PLPGSQL AS
                $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM resources WHERE id = NEW.resource_id AND space_id <> NEW.space_id) THEN
                        RAISE EXCEPTION 'The resource of a meter series must not belong to another space'
                            USING ERRCODE = 'integrity_constraint_violation';
                    END IF;
                    RETURN NEW;
                END;
                $$;

                CREATE TRIGGER check_resource
                    BEFORE INSERT OR UPDATE OF space_id, resource_id ON meter_series
                    FOR EACH ROW
                EXECUTE FUNCTION check_meter_series_resource();
                """);

            migrationBuilder.AlterColumn<Guid>(
                name: "meter_series_id",
                table: "consumptions",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_limits_residence_id_space_id",
                table: "limits",
                columns: new[] { "residence_id", "space_id" });

            migrationBuilder.CreateIndex(
                name: "ix_limits_space_id_resource_id_period_residence_id",
                table: "limits",
                columns: new[] { "space_id", "resource_id", "period", "residence_id" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.CreateIndex(
                name: "ix_consumptions_meter_series_id_space_id_resource_id",
                table: "consumptions",
                columns: new[] { "meter_series_id", "space_id", "resource_id" });

            migrationBuilder.CreateIndex(
                name: "ix_meter_series_residence_id_space_id",
                table: "meter_series",
                columns: new[] { "residence_id", "space_id" });

            migrationBuilder.CreateIndex(
                name: "ix_meter_series_resource_id",
                table: "meter_series",
                column: "resource_id");

            migrationBuilder.CreateIndex(
                name: "ix_meter_series_space_id_resource_id",
                table: "meter_series",
                columns: new[] { "space_id", "resource_id" },
                unique: true,
                filter: "is_default");

            migrationBuilder.CreateIndex(
                name: "ix_residences_space_id",
                table: "residences",
                column: "space_id");

            migrationBuilder.AddForeignKey(
                name: "fk_consumptions_meter_series_meter_series_id_space_id_resource",
                table: "consumptions",
                columns: new[] { "meter_series_id", "space_id", "resource_id" },
                principalTable: "meter_series",
                principalColumns: new[] { "id", "space_id", "resource_id" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_limits_residences_residence_id_space_id",
                table: "limits",
                columns: new[] { "residence_id", "space_id" },
                principalTable: "residences",
                principalColumns: new[] { "id", "space_id" },
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_consumptions_meter_series_meter_series_id_space_id_resource",
                table: "consumptions");

            migrationBuilder.DropForeignKey(
                name: "fk_limits_residences_residence_id_space_id",
                table: "limits");

            migrationBuilder.DropTable(
                name: "meter_series");

            migrationBuilder.DropTable(
                name: "residences");

            migrationBuilder.Sql("DROP FUNCTION check_meter_series_resource();");

            migrationBuilder.DropIndex(
                name: "ix_limits_residence_id_space_id",
                table: "limits");

            migrationBuilder.DropIndex(
                name: "ix_limits_space_id_resource_id_period_residence_id",
                table: "limits");

            migrationBuilder.DropIndex(
                name: "ix_consumptions_meter_series_id_space_id_resource_id",
                table: "consumptions");

            migrationBuilder.DropColumn(
                name: "residence_id",
                table: "limits");

            migrationBuilder.DropColumn(
                name: "meter_series_id",
                table: "consumptions");

            migrationBuilder.CreateIndex(
                name: "ix_limits_space_id_resource_id_period",
                table: "limits",
                columns: new[] { "space_id", "resource_id", "period" },
                unique: true);
        }
    }
}
