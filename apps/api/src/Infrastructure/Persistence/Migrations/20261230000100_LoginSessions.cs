using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace EnterpriseIT.Infrastructure.Persistence.Migrations;

// Session storage is managed with conditional SQL. No tracked entities or model changes.
[DbContext(typeof(AppDbContext))]
[Migration("20261230000100_LoginSessions")]
public class LoginSessions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        CREATE TABLE "LoginSessions" (
            "Id" uuid PRIMARY KEY,
            "UserId" uuid NOT NULL REFERENCES "Users" ("Id") ON DELETE CASCADE,
            "IdleUntil" timestamptz NOT NULL
        );
        CREATE INDEX "IX_LoginSessions_UserId" ON "LoginSessions" ("UserId");
        CREATE INDEX "IX_LoginSessions_IdleUntil" ON "LoginSessions" ("IdleUntil");
        CREATE FUNCTION revoke_login_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            DELETE FROM "LoginSessions" WHERE "UserId" = NEW."Id";
            RETURN NEW;
        END $$;
        CREATE TRIGGER revoke_login_sessions AFTER UPDATE ON "Users"
            FOR EACH ROW WHEN (OLD."PasswordHash" IS DISTINCT FROM NEW."PasswordHash"
                OR OLD."Role" IS DISTINCT FROM NEW."Role"
                OR OLD."IsActive" IS DISTINCT FROM NEW."IsActive")
            EXECUTE FUNCTION revoke_login_sessions();
        """);

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        DROP TRIGGER revoke_login_sessions ON "Users";
        DROP FUNCTION revoke_login_sessions();
        DROP TABLE "LoginSessions";
        """);
}
