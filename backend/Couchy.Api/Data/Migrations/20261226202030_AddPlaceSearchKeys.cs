using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Couchy.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPlaceSearchKeys : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "city_key",
                table: "profiles",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "district_key",
                table: "profiles",
                type: "text",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_profiles_city_key",
                table: "profiles",
                column: "city_key");

            migrationBuilder.CreateIndex(
                name: "IX_profiles_district_key",
                table: "profiles",
                column: "district_key");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_profiles_city_key",
                table: "profiles");

            migrationBuilder.DropIndex(
                name: "IX_profiles_district_key",
                table: "profiles");

            migrationBuilder.DropColumn(
                name: "city_key",
                table: "profiles");

            migrationBuilder.DropColumn(
                name: "district_key",
                table: "profiles");
        }
    }
}
