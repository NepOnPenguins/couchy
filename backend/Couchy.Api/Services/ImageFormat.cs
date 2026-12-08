namespace Couchy.Api.Services;

/// <summary>
/// Recognizes JPEG, PNG and WebP images by their first bytes. The type the browser sends is
/// not trusted: the stored content type comes from here, so a file is only ever served back
/// as one of these image types (never as HTML or script).
/// </summary>
public static class ImageFormat
{
    /// <returns>"image/jpeg", "image/png" or "image/webp", or null for anything else.</returns>
    public static string? Detect(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
            return "image/jpeg";

        if (bytes.Length >= 8 && bytes[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
            return "image/png";

        // "RIFF" <size> "WEBP"
        if (bytes.Length >= 12 && bytes[..4].SequenceEqual("RIFF"u8) && bytes[8..12].SequenceEqual("WEBP"u8))
            return "image/webp";

        return null;
    }
}
