using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EnterpriseIT.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ExpandEmployee : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_forms_Employees_EmployeeId",
                table: "forms");

            migrationBuilder.DropForeignKey(
                name: "FK_Machines_Employees_AssignedEmployeeId",
                table: "Machines");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_Employees_EmployeeId",
                table: "Users");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Employees",
                table: "Employees");

            // Add first/last name columns before dropping the old Name column so we can copy data
            migrationBuilder.Sql(@"ALTER TABLE ""Employees"" ADD COLUMN IF NOT EXISTS first_name character varying(100) NOT NULL DEFAULT ''");
            migrationBuilder.Sql(@"ALTER TABLE ""Employees"" ADD COLUMN IF NOT EXISTS last_name character varying(100) NOT NULL DEFAULT ''");
            migrationBuilder.Sql(@"
                UPDATE ""Employees""
                SET first_name = CASE
                    WHEN position(' ' IN ""Name"") > 0
                    THEN substring(""Name"" FROM 1 FOR position(' ' IN ""Name"") - 1)
                    ELSE ""Name""
                END,
                last_name = CASE
                    WHEN position(' ' IN ""Name"") > 0
                    THEN substring(""Name"" FROM position(' ' IN ""Name"") + 1)
                    ELSE ''
                END");

            migrationBuilder.DropColumn(
                name: "Name",
                table: "Employees");

            migrationBuilder.RenameTable(
                name: "Employees",
                newName: "employees");

            migrationBuilder.RenameColumn(
                name: "Email",
                table: "employees",
                newName: "email");

            migrationBuilder.RenameColumn(
                name: "Department",
                table: "employees",
                newName: "department");

            migrationBuilder.RenameColumn(
                name: "Id",
                table: "employees",
                newName: "id");

            migrationBuilder.RenameColumn(
                name: "CreatedAt",
                table: "employees",
                newName: "created_at");

            migrationBuilder.AlterColumn<string>(
                name: "email",
                table: "employees",
                type: "character varying(255)",
                maxLength: 255,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "department",
                table: "employees",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "balance",
                table: "employees",
                type: "numeric(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "commission_rate",
                table: "employees",
                type: "numeric(18,4)",
                precision: 18,
                scale: 4,
                nullable: true);

            // first_name already added via Sql above (with data migration)

            migrationBuilder.AddColumn<DateOnly>(
                name: "hire_date",
                table: "employees",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_active",
                table: "employees",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            // last_name already added via Sql above (with data migration)

            migrationBuilder.AddColumn<string>(
                name: "notes",
                table: "employees",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "outstanding_debt",
                table: "employees",
                type: "numeric(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "position",
                table: "employees",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "role",
                table: "employees",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "employee");

            migrationBuilder.AddColumn<decimal>(
                name: "salary_rate",
                table: "employees",
                type: "numeric(18,4)",
                precision: 18,
                scale: 4,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "salary_type",
                table: "employees",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "status",
                table: "employees",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "active");

            migrationBuilder.AddColumn<DateOnly>(
                name: "termination_date",
                table: "employees",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "updated_at",
                table: "employees",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddPrimaryKey(
                name: "PK_employees",
                table: "employees",
                column: "id");

            migrationBuilder.AddForeignKey(
                name: "FK_forms_employees_EmployeeId",
                table: "forms",
                column: "EmployeeId",
                principalTable: "employees",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Machines_employees_AssignedEmployeeId",
                table: "Machines",
                column: "AssignedEmployeeId",
                principalTable: "employees",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Users_employees_EmployeeId",
                table: "Users",
                column: "EmployeeId",
                principalTable: "employees",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_forms_employees_EmployeeId",
                table: "forms");

            migrationBuilder.DropForeignKey(
                name: "FK_Machines_employees_AssignedEmployeeId",
                table: "Machines");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_employees_EmployeeId",
                table: "Users");

            migrationBuilder.DropPrimaryKey(
                name: "PK_employees",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "balance",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "commission_rate",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "first_name",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "hire_date",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "is_active",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "last_name",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "notes",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "outstanding_debt",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "position",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "role",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "salary_rate",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "salary_type",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "status",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "termination_date",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "updated_at",
                table: "employees");

            migrationBuilder.RenameTable(
                name: "employees",
                newName: "Employees");

            migrationBuilder.RenameColumn(
                name: "email",
                table: "Employees",
                newName: "Email");

            migrationBuilder.RenameColumn(
                name: "department",
                table: "Employees",
                newName: "Department");

            migrationBuilder.RenameColumn(
                name: "id",
                table: "Employees",
                newName: "Id");

            migrationBuilder.RenameColumn(
                name: "created_at",
                table: "Employees",
                newName: "CreatedAt");

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "Employees",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(255)",
                oldMaxLength: 255);

            migrationBuilder.AlterColumn<string>(
                name: "Department",
                table: "Employees",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(100)",
                oldMaxLength: 100,
                oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Name",
                table: "Employees",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddPrimaryKey(
                name: "PK_Employees",
                table: "Employees",
                column: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_forms_Employees_EmployeeId",
                table: "forms",
                column: "EmployeeId",
                principalTable: "Employees",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Machines_Employees_AssignedEmployeeId",
                table: "Machines",
                column: "AssignedEmployeeId",
                principalTable: "Employees",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Users_Employees_EmployeeId",
                table: "Users",
                column: "EmployeeId",
                principalTable: "Employees",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
