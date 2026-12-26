using Couchy.Api.Common;
using Couchy.Api.Data;
using Couchy.Api.Dtos;
using Couchy.Api.Entities;
using Couchy.Api.Enums;
using Microsoft.EntityFrameworkCore;

namespace Couchy.Api.Services;

/// <summary>The profile picture and the 3 to 6 gallery photos of a profile.</summary>
public class PhotoService
{
    private readonly CouchyDbContext _db;

    public PhotoService(CouchyDbContext db)
    {
        _db = db;
    }

    /// <summary>The address a photo is served at (GET, public).</summary>
    public static string UrlOf(Guid photoId) => $"/api/v1/photos/{photoId}";

    /// <summary>Sets the profile picture, replacing the old one.</summary>
    public async Task<PhotoResponse> SetAvatarAsync(string username, IFormFile? file)
    {
        var profileId = await GetProfileIdAsync(username);
        var photo = await ReadPhotoAsync(file, profileId);
        photo.IsAvatar = true;

        await using var transaction = await _db.Database.BeginTransactionAsync();
        await _db.ProfilePhotos.Where(p => p.ProfileId == profileId && p.IsAvatar).ExecuteDeleteAsync();
        _db.ProfilePhotos.Add(photo);
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        return ToResponse(photo.PhotoId);
    }

    public async Task DeleteAvatarAsync(string username)
    {
        var profileId = await GetProfileIdAsync(username);
        await _db.ProfilePhotos.Where(p => p.ProfileId == profileId && p.IsAvatar).ExecuteDeleteAsync();
    }

    /// <summary>
    /// Replaces the gallery in one step: the photos in <paramref name="keep"/> stay (in that
    /// order), the new files are added after them, and every other gallery photo is deleted.
    /// The result must have 3 to 6 photos; otherwise nothing changes.
    /// </summary>
    public async Task<List<PhotoResponse>> ReplaceGalleryAsync(string username, IReadOnlyList<Guid> keep, IReadOnlyList<IFormFile> files)
    {
        var profileId = await GetProfileIdAsync(username);

        var total = keep.Count + files.Count;
        if (total < ProfilePhoto.MinGalleryPhotos || total > ProfilePhoto.MaxGalleryPhotos)
            throw ApiException.BadRequest(
                $"A profile needs {ProfilePhoto.MinGalleryPhotos} to {ProfilePhoto.MaxGalleryPhotos} photos (this would leave {total})");
        if (keep.Distinct().Count() != keep.Count)
            throw ApiException.BadRequest("The same photo is listed twice");

        var current = await _db.ProfilePhotos
            .Where(p => p.ProfileId == profileId && !p.IsAvatar)
            .Select(p => p.PhotoId)
            .ToListAsync();
        if (keep.Any(id => !current.Contains(id)))
            throw ApiException.BadRequest("A photo to keep is not one of this profile's photos");

        // Read and check every file before changing anything.
        var added = new List<ProfilePhoto>();
        foreach (var file in files)
            added.Add(await ReadPhotoAsync(file, profileId));

        await using var transaction = await _db.Database.BeginTransactionAsync();

        var removed = current.Except(keep).ToList();
        if (removed.Count > 0)
            await _db.ProfilePhotos.Where(p => removed.Contains(p.PhotoId)).ExecuteDeleteAsync();

        for (var i = 0; i < keep.Count; i++)
        {
            var id = keep[i];
            var position = i;
            await _db.ProfilePhotos.Where(p => p.PhotoId == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.Position, position));
        }

        for (var i = 0; i < added.Count; i++)
            added[i].Position = keep.Count + i;
        _db.ProfilePhotos.AddRange(added);
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        return keep.Concat(added.Select(p => p.PhotoId)).Select(ToResponse).ToList();
    }

    /// <summary>The image bytes and their type, for GET /api/v1/photos/{id}.</summary>
    public async Task<(byte[] Data, string ContentType)> GetImageAsync(Guid photoId)
    {
        var photo = await _db.ProfilePhotos.AsNoTracking()
                        .Where(p => p.PhotoId == photoId && p.Profile.User.Status == UserStatus.ACTIVE)
                        .Select(p => new { p.Data, p.ContentType })
                        .FirstOrDefaultAsync()
                    ?? throw ApiException.NotFound("Photo not found");
        return (photo.Data, photo.ContentType);
    }

    /// <summary>
    /// The photos of the given profiles, without their bytes: what profile responses need.
    /// Profiles without photos are missing from the result.
    /// </summary>
    public async Task<Dictionary<long, ProfilePhotos>> GetPhotosOfAsync(IReadOnlyCollection<long> profileIds)
    {
        var rows = await _db.ProfilePhotos.AsNoTracking()
            .Where(p => profileIds.Contains(p.ProfileId))
            .Select(p => new { p.ProfileId, p.PhotoId, p.IsAvatar, p.Position })
            .ToListAsync();

        return rows
            .GroupBy(r => r.ProfileId)
            .ToDictionary(
                g => g.Key,
                g => new ProfilePhotos(
                    g.Where(r => r.IsAvatar).Select(r => (Guid?)r.PhotoId).FirstOrDefault(),
                    g.Where(r => !r.IsAvatar).OrderBy(r => r.Position).Select(r => r.PhotoId).ToList()));
    }

    public async Task<ProfilePhotos> GetPhotosOfAsync(long profileId) =>
        (await GetPhotosOfAsync(new[] { profileId })).GetValueOrDefault(profileId, ProfilePhotos.None);

    private async Task<long> GetProfileIdAsync(string username)
    {
        var profileId = await _db.Profiles
            .Where(p => p.User.Username == username)
            .Select(p => (long?)p.ProfileId)
            .FirstOrDefaultAsync();
        return profileId ?? throw ApiException.NotFound("Profile must be created first");
    }

    /// <summary>Checks the size and the image type, removes the metadata, and makes a new photo row.</summary>
    private static async Task<ProfilePhoto> ReadPhotoAsync(IFormFile? file, long profileId)
    {
        if (file == null || file.Length == 0)
            throw ApiException.BadRequest("Choose a photo to upload");
        if (file.Length > ProfilePhoto.MaxBytes)
            throw ApiException.BadRequest($"Each photo must be at most {ProfilePhoto.MaxBytes / (1024 * 1024)} MB");

        using var buffer = new MemoryStream((int)file.Length);
        await file.CopyToAsync(buffer);
        var data = buffer.ToArray();

        var contentType = ImageFormat.Detect(data)
                          ?? throw ApiException.BadRequest("Photos must be JPG, PNG or WebP images");

        var clean = ImageMetadata.Strip(data, contentType)
                    ?? throw ApiException.BadRequest("This photo is damaged and cannot be used");

        return new ProfilePhoto
        {
            PhotoId = Guid.NewGuid(),
            ProfileId = profileId,
            ContentType = contentType,
            Data = clean,
            MetadataStripped = true,
            CreatedAt = Clock.Now()
        };
    }

    private static PhotoResponse ToResponse(Guid photoId) => new() { Id = photoId, Url = UrlOf(photoId) };
}

/// <summary>A profile's photo ids: the profile picture (if any) and the gallery, in order.</summary>
public record ProfilePhotos(Guid? AvatarId, IReadOnlyList<Guid> GalleryIds)
{
    public static readonly ProfilePhotos None = new(null, Array.Empty<Guid>());
}
