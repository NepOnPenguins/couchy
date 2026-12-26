using Couchy.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Storage;

namespace Couchy.Api.Data;

/// <summary>
/// Brings the database up to date on start: creates it if needed and runs the migrations
/// (see Migrations/) it does not have yet.
/// </summary>
public static class DatabaseSetup
{
    public static void Apply(CouchyDbContext db, ILogger logger)
    {
        AdoptDatabaseWithoutMigrations(db, logger);
        db.Database.Migrate();
        PhotoCleanup.Apply(db, logger);
        FillPlaceKeys(db);
    }

    /// <summary>Makes the search keys of profiles that were saved before the keys existed.</summary>
    public static void FillPlaceKeys(CouchyDbContext db)
    {
        var profiles = db.Profiles.Where(p => p.Location!.City != null && p.Location.CityKey == null).ToList();
        foreach (var location in profiles.Select(p => p.Location!))
        {
            location.CityKey = PlaceKey.Of(location.City);
            location.DistrictKey = PlaceKey.Of(location.District);
        }
        db.SaveChanges();
    }

    /// <summary>
    /// Databases from before migrations already have the tables that the first migration creates.
    /// They get the few changes they may still lack, and the first migration is marked as done.
    /// </summary>
    private static void AdoptDatabaseWithoutMigrations(CouchyDbContext db, ILogger logger)
    {
        var history = db.GetService<IHistoryRepository>();
        if (!db.GetService<IRelationalDatabaseCreator>().Exists() || history.Exists() || !HasUsersTable(db)) return;

        var firstMigration = db.Database.GetMigrations().First();
        logger.LogInformation("Database without migrations found, continuing from {Migration}", firstMigration);

        using var transaction = db.Database.BeginTransaction();

        // The about text grew from a shorter limit to 5000 characters.
        db.Database.ExecuteSqlRaw("ALTER TABLE profiles ALTER COLUMN about TYPE character varying(5000);");

        db.Database.ExecuteSqlRaw("""
            CREATE TABLE IF NOT EXISTS profile_photos (
                photo_id uuid NOT NULL,
                profile_id bigint NOT NULL,
                is_avatar boolean NOT NULL,
                position integer NOT NULL,
                content_type text NOT NULL,
                data bytea NOT NULL,
                created_at timestamp without time zone NOT NULL,
                CONSTRAINT "PK_profile_photos" PRIMARY KEY (photo_id),
                CONSTRAINT "FK_profile_photos_profiles_profile_id" FOREIGN KEY (profile_id)
                    REFERENCES profiles (profile_id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS "IX_profile_photos_profile_id" ON profile_photos (profile_id);
            """);

        // Photos stored before this column existed still have their metadata; PhotoCleanup removes it.
        db.Database.ExecuteSqlRaw("""
            ALTER TABLE profile_photos ADD COLUMN IF NOT EXISTS metadata_stripped boolean NOT NULL DEFAULT false;
            ALTER TABLE profile_photos ALTER COLUMN metadata_stripped DROP DEFAULT;
            """);

        db.Database.ExecuteSqlRaw(history.GetCreateScript());
        db.Database.ExecuteSqlRaw(history.GetInsertScript(new HistoryRow(firstMigration, ProductInfo.GetVersion())));
        transaction.Commit();
    }

    private static bool HasUsersTable(CouchyDbContext db) =>
        db.Database.SqlQueryRaw<bool>("SELECT to_regclass('users') IS NOT NULL AS \"Value\"").Single();
}
