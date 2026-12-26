namespace Couchy.Api.Entities;

/// <summary>
/// A photo of a profile: the profile picture (IsAvatar) or one of the 3 to 6 gallery photos.
/// The image itself is stored in the database (a bytea column), so it is backed up with the
/// rest of the data and needs no file storage. Profile queries never load this table's bytes.
/// </summary>
public class ProfilePhoto
{
    public const int MaxBytes = 5 * 1024 * 1024;
    public const int MinGalleryPhotos = 3;
    public const int MaxGalleryPhotos = 6;

    // A random id: photo addresses cannot be guessed, and a replaced photo gets a new address.
    public Guid PhotoId { get; set; }

    public long ProfileId { get; set; }
    public Profile Profile { get; set; } = null!;

    public bool IsAvatar { get; set; }

    // Order of the gallery photos, starting at 0 (always 0 for the profile picture).
    public int Position { get; set; }

    public string ContentType { get; set; } = "";
    public byte[] Data { get; set; } = Array.Empty<byte>();
    public DateTime CreatedAt { get; set; }

    // False only for photos stored before uploads were cleaned (see PhotoCleanup).
    public bool MetadataStripped { get; set; }
}
