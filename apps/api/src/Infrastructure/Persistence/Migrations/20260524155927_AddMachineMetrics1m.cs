using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace EnterpriseIT.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddMachineMetrics1m : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "MachineMetrics1m",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MachineId = table.Column<Guid>(type: "uuid", nullable: false),
                    BucketAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    AvgCpuPct = table.Column<short>(type: "smallint", nullable: true),
                    AvgRamPct = table.Column<short>(type: "smallint", nullable: true),
                    AvgDiskGb = table.Column<short>(type: "smallint", nullable: true),
                    AvgNetUpKbps = table.Column<int>(type: "integer", nullable: true),
                    AvgNetDnKbps = table.Column<int>(type: "integer", nullable: true),
                    SampleCount = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MachineMetrics1m", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MachineMetrics1m_Machines_MachineId",
                        column: x => x.MachineId,
                        principalTable: "Machines",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MachineMetrics1m_BucketAt",
                table: "MachineMetrics1m",
                column: "BucketAt");

            migrationBuilder.CreateIndex(
                name: "IX_MachineMetrics1m_MachineId_BucketAt",
                table: "MachineMetrics1m",
                columns: new[] { "MachineId", "BucketAt" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MachineMetrics1m");
        }
    }
}
