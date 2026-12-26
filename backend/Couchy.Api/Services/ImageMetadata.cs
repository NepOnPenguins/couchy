using System.Buffers.Binary;

namespace Couchy.Api.Services;

/// <summary>
/// Removes metadata from JPEG, PNG and WebP files. Phones write the GPS position into their
/// photos, and photos here are public, so keeping it would give away where a member lives.
///
/// The picture itself is copied byte for byte (no quality loss). Only the parts needed to show
/// it are kept, so unknown kinds of metadata are dropped too, and so is anything after the end
/// of the image. The one Exif value that survives (in JPEG and WebP) is the orientation, without
/// which phone photos would appear sideways.
/// </summary>
public static class ImageMetadata
{
    private const int NormalOrientation = 1;

    /// <param name="contentType">The type found by <see cref="ImageFormat.Detect"/>.</param>
    /// <returns>The file without metadata, or null when the file is damaged.</returns>
    public static byte[]? Strip(byte[] data, string contentType) => contentType switch
    {
        "image/jpeg" => StripJpeg(data),
        "image/png" => StripPng(data),
        "image/webp" => StripWebp(data),
        _ => null
    };

    // ----- JPEG: a list of segments (FF, marker, 2-byte length, content) and compressed scans -----

    private static byte[]? StripJpeg(ReadOnlySpan<byte> data)
    {
        const byte startOfImage = 0xD8, endOfImage = 0xD9, startOfScan = 0xDA, comment = 0xFE;

        var output = new MemoryStream(data.Length);
        output.Write([0xFF, startOfImage]);
        var position = 2;
        var hasScan = false;
        var hasExif = false;

        while (position < data.Length)
        {
            if (data[position] != 0xFF) return null;
            // Any number of FF bytes may come before a marker.
            while (position < data.Length && data[position] == 0xFF) position++;
            if (position >= data.Length) break;
            var marker = data[position++];

            if (marker == endOfImage) break;

            if (position + 2 > data.Length) return null;
            var length = BinaryPrimitives.ReadUInt16BigEndian(data[position..]);
            if (length < 2 || position + length > data.Length) return null;
            var segment = data.Slice(position, length);
            var content = segment[2..];
            position += length;

            if (marker is >= 0xE0 and <= 0xEF or comment)
            {
                if (marker == 0xE1 && !hasExif && content.StartsWith("Exif\0\0"u8))
                {
                    hasExif = true;
                    var orientation = ReadOrientation(content[6..]);
                    if (orientation != NormalOrientation)
                    {
                        byte[] exif = [.. "Exif\0\0"u8, .. OrientationOnly(orientation)];
                        output.Write([0xFF, 0xE1, 0, (byte)(exif.Length + 2)]);
                        output.Write(exif);
                    }
                }

                // Needed to show the right colors: JFIF, the ICC color profile and Adobe's color transform.
                var keep = (marker == 0xE0 && content.StartsWith("JFIF\0"u8))
                           || (marker == 0xE2 && content.StartsWith("ICC_PROFILE\0"u8))
                           || (marker == 0xEE && content.StartsWith("Adobe"u8));
                if (!keep) continue;
            }

            output.Write([0xFF, marker]);
            output.Write(segment);

            if (marker == startOfScan)
            {
                hasScan = true;
                var end = EndOfScan(data, position);
                output.Write(data[position..end]);
                position = end;
            }
        }

        if (!hasScan) return null;
        output.Write([0xFF, endOfImage]);
        return output.ToArray();
    }

    /// <summary>Where the compressed data ends: at the next marker that is not part of it.</summary>
    private static int EndOfScan(ReadOnlySpan<byte> data, int position)
    {
        for (; position + 1 < data.Length; position++)
        {
            if (data[position] != 0xFF) continue;
            // FF 00 is a plain FF byte, FF FF is padding and D0 to D7 are restart markers.
            if (data[position + 1] is not (0x00 or 0xFF or (>= 0xD0 and <= 0xD7))) return position;
        }
        return data.Length;
    }

    // ----- PNG: a signature, then chunks (4-byte length, 4-letter type, content, checksum) -----

    private static readonly HashSet<string> PngChunksToKeep =
    [
        "IHDR", "PLTE", "IDAT", "IEND", "tRNS", // the image
        "cHRM", "gAMA", "iCCP", "sBIT", "sRGB", "cICP", "mDCV", "cLLI", // colors
        "bKGD", "pHYs", // background and pixel shape
        "acTL", "fcTL", "fdAT" // animation
    ];

    private static byte[]? StripPng(ReadOnlySpan<byte> data)
    {
        const int signatureLength = 8, chunkOverhead = 12;

        var output = new MemoryStream(data.Length);
        output.Write(data[..signatureLength]);
        var position = signatureLength;

        while (position + chunkOverhead <= data.Length)
        {
            var length = BinaryPrimitives.ReadUInt32BigEndian(data[position..]);
            if (length > data.Length - position - chunkOverhead) return null;

            var chunk = data.Slice(position, (int)length + chunkOverhead);
            var type = System.Text.Encoding.ASCII.GetString(chunk.Slice(4, 4));
            position += chunk.Length;

            if (PngChunksToKeep.Contains(type)) output.Write(chunk);
            if (type == "IEND") return output.ToArray();
        }

        return null;
    }

    // ----- WebP: "RIFF", size, "WEBP", then chunks (4-letter type, 4-byte length, content, padding) -----

    private static byte[]? StripWebp(ReadOnlySpan<byte> data)
    {
        const int headerLength = 12;
        const byte exifFlag = 0x08, xmpFlag = 0x04;

        var end = BinaryPrimitives.ReadUInt32LittleEndian(data[4..]) + 8L;
        if (end > data.Length) return null;
        data = data[..(int)end];

        var output = new MemoryStream(data.Length);
        output.Write(data[..Math.Min(headerLength, data.Length)]);
        var position = headerLength;
        var flagsPosition = -1;
        var hasImage = false;
        var orientation = NormalOrientation;

        while (position + 8 <= data.Length)
        {
            var type = data.Slice(position, 4);
            var length = BinaryPrimitives.ReadUInt32LittleEndian(data[(position + 4)..]);
            if (length > data.Length - position - 8) return null;
            var content = data.Slice(position + 8, (int)length);
            position += 8 + content.Length + content.Length % 2;

            if (type.SequenceEqual("EXIF"u8))
            {
                // Some programs repeat the prefix that Exif has in JPEG files.
                orientation = ReadOrientation(content.StartsWith("Exif\0\0"u8) ? content[6..] : content);
                continue;
            }

            if (type.SequenceEqual("VP8X"u8))
            {
                if (content.Length < 10) return null;
                flagsPosition = (int)output.Position + 8;
            }
            else if (type.SequenceEqual("VP8 "u8) || type.SequenceEqual("VP8L"u8) || type.SequenceEqual("ANMF"u8))
            {
                hasImage = true;
            }
            else if (!type.SequenceEqual("ALPH"u8) && !type.SequenceEqual("ANIM"u8) && !type.SequenceEqual("ICCP"u8))
            {
                continue;
            }

            WriteWebpChunk(output, type, content);
        }

        if (!hasImage) return null;

        // Only files with a VP8X chunk can have Exif; its flags say what else is in the file.
        var keepOrientation = flagsPosition >= 0 && orientation != NormalOrientation;
        if (keepOrientation) WriteWebpChunk(output, "EXIF"u8, OrientationOnly(orientation));

        var result = output.ToArray();
        if (flagsPosition >= 0)
        {
            result[flagsPosition] &= unchecked((byte)~(exifFlag | xmpFlag));
            if (keepOrientation) result[flagsPosition] |= exifFlag;
        }
        BinaryPrimitives.WriteUInt32LittleEndian(result.AsSpan(4), (uint)result.Length - 8);
        return result;
    }

    private static void WriteWebpChunk(MemoryStream output, ReadOnlySpan<byte> type, ReadOnlySpan<byte> content)
    {
        Span<byte> length = stackalloc byte[4];
        BinaryPrimitives.WriteUInt32LittleEndian(length, (uint)content.Length);
        output.Write(type);
        output.Write(length);
        output.Write(content);
        if (content.Length % 2 == 1) output.WriteByte(0);
    }

    // ----- Exif: a TIFF header, then a table of 12-byte entries (tag, type, count, value) -----

    private const ushort OrientationTag = 0x0112;

    /// <returns>1 to 8, or 1 (upright) when the orientation is missing or unreadable.</returns>
    private static int ReadOrientation(ReadOnlySpan<byte> tiff)
    {
        if (tiff.Length < 8) return NormalOrientation;
        var littleEndian = tiff.StartsWith("II"u8);
        if (!littleEndian && !tiff.StartsWith("MM"u8)) return NormalOrientation;

        var table = littleEndian
            ? BinaryPrimitives.ReadUInt32LittleEndian(tiff[4..])
            : BinaryPrimitives.ReadUInt32BigEndian(tiff[4..]);
        if (table > tiff.Length - 2) return NormalOrientation;

        var entries = tiff[(int)table..];
        var count = ReadUInt16(entries, littleEndian);
        entries = entries[2..];

        for (var i = 0; i < count && entries.Length >= 12; i++, entries = entries[12..])
        {
            if (ReadUInt16(entries, littleEndian) != OrientationTag) continue;
            var value = ReadUInt16(entries[8..], littleEndian);
            return value is >= 1 and <= 8 ? value : NormalOrientation;
        }

        return NormalOrientation;
    }

    private static ushort ReadUInt16(ReadOnlySpan<byte> bytes, bool littleEndian) => littleEndian
        ? BinaryPrimitives.ReadUInt16LittleEndian(bytes)
        : BinaryPrimitives.ReadUInt16BigEndian(bytes);

    /// <summary>Exif data (big-endian TIFF) with the orientation as its only entry.</summary>
    private static byte[] OrientationOnly(int orientation) =>
    [
        (byte)'M', (byte)'M', 0, 42, 0, 0, 0, 8, // header: the table starts at byte 8
        0, 1, // one entry
        0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, (byte)orientation, 0, 0, // tag, type (short), count, value
        0, 0, 0, 0 // no further tables
    ];
}
