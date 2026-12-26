using Couchy.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Couchy.Api.Data;

/// <summary>
/// Removes metadata (such as GPS positions) from photos that were stored before uploads were
/// cleaned. Cleaned photos are marked, so each one is done once.
/// </summary>
public static class PhotoCleanup
{
    public static void Apply(CouchyDbContext db, ILogger logger)
    {
        var ids = db.ProfilePhotos.Where(p => !p.MetadataStripped).Select(p => p.PhotoId).ToList();

        // One at a time: together the photos may not fit in memory.
        foreach (var id in ids)
        {
            var photo = db.ProfilePhotos.Single(p => p.PhotoId == id);
            var clean = ImageMetadata.Strip(photo.Data, photo.ContentType);
            if (clean == null)
            {
                logger.LogWarning("Photo {PhotoId} is damaged, so its metadata could not be removed", id);
            }
            else
            {
                photo.Data = clean;
                photo.MetadataStripped = true;
                db.SaveChanges();
            }
            db.ChangeTracker.Clear();
        }
    }
}
