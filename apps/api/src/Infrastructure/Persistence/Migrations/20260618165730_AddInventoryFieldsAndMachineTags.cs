using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EnterpriseIT.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddInventoryFieldsAndMachineTags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "Machines",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<List<string>>(
                name: "Tags",
                table: "Machines",
                type: "text[]",
                nullable: false,
                defaultValueSql: "ARRAY[]::text[]");

            migrationBuilder.AddColumn<Guid>(
                name: "AssignedEmployeeId",
                table: "Inventory",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "AssignedToEmployeeAt",
                table: "Inventory",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Condition",
                table: "Inventory",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "Inventory",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "PurchaseDate",
                table: "Inventory",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "PurchasePrice",
                table: "Inventory",
                type: "numeric(18,2)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "Inventory",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Vendor",
                table: "Inventory",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "WarrantyExpiresAt",
                table: "Inventory",
                type: "date",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Inventory_AssignedEmployeeId",
                table: "Inventory",
                column: "AssignedEmployeeId");

            migrationBuilder.AddForeignKey(
                name: "FK_Inventory_employees_AssignedEmployeeId",
                table: "Inventory",
                column: "AssignedEmployeeId",
                principalTable: "employees",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Inventory_employees_AssignedEmployeeId",
                table: "Inventory");

            migrationBuilder.DropIndex(
                name: "IX_Inventory_AssignedEmployeeId",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "Machines");

            migrationBuilder.DropColumn(
                name: "Tags",
                table: "Machines");

            migrationBuilder.DropColumn(
                name: "AssignedEmployeeId",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "AssignedToEmployeeAt",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "Condition",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "PurchaseDate",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "PurchasePrice",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "Vendor",
                table: "Inventory");

            migrationBuilder.DropColumn(
                name: "WarrantyExpiresAt",
                table: "Inventory");
        }
    }
}
