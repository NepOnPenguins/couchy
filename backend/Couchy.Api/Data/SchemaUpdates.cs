using Microsoft.EntityFrameworkCore;

namespace Couchy.Api.Data;

/// <summary>
/// The app uses EnsureCreated instead of migrations, and EnsureCreated does nothing when the
/// database already exists. These statements bring an older database up to date. Each one can
/// run any number of times, so they run on every start.
/// </summary>
public static class SchemaUpdates
{
    public static void Apply(CouchyDbContext db)
    {
        // The about text grew from a shorter limit to 5000 characters (Profile.AboutMaxLength).
        db.Database.ExecuteSqlRaw("ALTER TABLE profiles ALTER COLUMN about TYPE character varying(5000);");

        // Profile and gallery photos. Must match the ProfilePhoto mapping in CouchyDbContext.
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
        db.Database.ExecuteSqlRaw("ALTER TABLE profile_photos ADD COLUMN IF NOT EXISTS metadata_stripped boolean NOT NULL DEFAULT false;");
    }
}
