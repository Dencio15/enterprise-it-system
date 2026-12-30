using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EnterpriseIT.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDiskFreePct : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "DiskFreePct",
                table: "MachineMetrics",
                type: "smallint",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DiskFreePct",
                table: "MachineMetrics");
        }
    }
}
