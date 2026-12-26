using System.Buffers.Binary;
using System.Text;
using Couchy.Api.Services;

namespace Couchy.Api.Tests;

public class ImageMetadataTests
{
    /// <summary>Stands in for a GPS position: it must not be anywhere in a cleaned file.</summary>
    public const string Secret = "GPS 38.4237N 27.1428E";

    private static readonly byte[] Scan = [0x12, 0xFF, 0x00, 0x34, 0xFF, 0xD0, 0x56];

    /// <summary>A phone-like JPEG: the secret is in the Exif, XMP and comment parts and after the end.</summary>
    public static byte[] JpegWithGps(int orientation = 6, bool littleEndian = false) =>
    [
        0xFF, 0xD8,
        .. Segment(0xE0, "JFIF\0"u8.ToArray()),
        .. Segment(0xE1, [.. "Exif\0\0"u8, .. Exif(orientation, littleEndian)]),
        .. Segment(0xE1, Bytes("http://ns.adobe.com/xap/1.0/\0" + Secret)),
        .. Segment(0xE2, Bytes("ICC_PROFILE\0colors")),
        .. Segment(0xE2, Bytes("MPF\0" + Secret)),
        .. Segment(0xED, Bytes(Secret)),
        .. Segment(0xFE, Bytes(Secret)),
        .. Segment(0xDB, [1, 2, 3]),
        .. Segment(0xDA, [4, 5]), .. Scan,
        .. Segment(0xC4, [6]), // progressive files have tables between several scans
        .. Segment(0xDA, [7, 8]), .. Scan,
        0xFF, 0xD9,
        .. Bytes(Secret)
    ];

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void Jpeg_keeps_only_the_image_its_colors_and_the_orientation(bool littleEndian)
    {
        byte[] expected =
        [
            0xFF, 0xD8,
            .. Segment(0xE0, "JFIF\0"u8.ToArray()),
            .. Segment(0xE1, [.. "Exif\0\0"u8, .. OrientationOnly(6)]),
            .. Segment(0xE2, Bytes("ICC_PROFILE\0colors")),
            .. Segment(0xDB, [1, 2, 3]),
            .. Segment(0xDA, [4, 5]), .. Scan,
            .. Segment(0xC4, [6]),
            .. Segment(0xDA, [7, 8]), .. Scan,
            0xFF, 0xD9
        ];

        Assert.Equal(expected, ImageMetadata.Strip(JpegWithGps(6, littleEndian), "image/jpeg"));
    }

    [Theory]
    [InlineData(1)] // upright: nothing to remember
    [InlineData(99)] // not a real orientation
    public void Jpeg_without_a_rotation_gets_no_exif(int orientation)
    {
        var clean = ImageMetadata.Strip(JpegWithGps(orientation), "image/jpeg")!;
        Assert.False(Contains(clean, "Exif"));
    }

    [Fact]
    public void Png_loses_text_exif_and_anything_after_the_end()
    {
        byte[] signature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        byte[] image = [.. signature, .. PngChunk("IHDR", "size"), .. PngChunk("iCCP", "colors"), .. PngChunk("IDAT", "pixels"), .. PngChunk("IEND", "")];
        byte[] file =
        [
            .. signature, .. PngChunk("IHDR", "size"), .. PngChunk("iCCP", "colors"), .. PngChunk("eXIf", Secret), .. PngChunk("iTXt", Secret),
            .. PngChunk("IDAT", "pixels"), .. PngChunk("tEXt", Secret), .. PngChunk("IEND", ""), .. Bytes(Secret)
        ];

        Assert.Equal(image, ImageMetadata.Strip(file, "image/png"));
    }

    [Fact]
    public void Webp_loses_exif_and_xmp_but_keeps_the_orientation()
    {
        const byte alpha = 0x10, exif = 0x08, xmp = 0x04;
        var file = Webp(
            WebpChunk("VP8X", [alpha | exif | xmp, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
            WebpChunk("ALPH", [1, 2, 3]), WebpChunk("VP8 ", [4, 5]),
            WebpChunk("EXIF", Exif(6, littleEndian: true)), WebpChunk("XMP ", Bytes(Secret)));
        var expected = Webp(
            WebpChunk("VP8X", [alpha | exif, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
            WebpChunk("ALPH", [1, 2, 3]), WebpChunk("VP8 ", [4, 5]),
            WebpChunk("EXIF", OrientationOnly(6)));

        Assert.Equal(expected, ImageMetadata.Strip([.. file, .. Bytes(Secret)], "image/webp"));
    }

    [Fact]
    public void Simple_webp_stays_the_same()
    {
        var file = Webp(WebpChunk("VP8L", [1, 2, 3]));
        Assert.Equal(file, ImageMetadata.Strip(file, "image/webp"));
    }

    [Theory]
    [InlineData("image/jpeg", new byte[] { 0xFF, 0xD8, 0xFF, 0xE1, 0xFF, 0xFF, 0x00 })] // longer than the file
    [InlineData("image/jpeg", new byte[] { 0xFF, 0xD8, 0xFF, 0xD9 })] // no picture
    [InlineData("image/png", new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0xFF, 0xFF, 0xFF, 0xFF, 0, 0, 0, 0, 0, 0, 0, 0 })]
    [InlineData("image/webp", new byte[] { 0x52, 0x49, 0x46, 0x46, 0xFF, 0xFF, 0xFF, 0xFF, 0x57, 0x45, 0x42, 0x50 })]
    public void Damaged_files_are_refused(string contentType, byte[] file)
    {
        Assert.Null(ImageMetadata.Strip(file, contentType));
    }

    [Fact]
    public void Cut_off_or_garbled_files_never_crash()
    {
        var random = new Random(1);
        var webp = Webp(WebpChunk("VP8X", new byte[10]), WebpChunk("VP8 ", [4, 5]), WebpChunk("EXIF", Exif(6, true)));
        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, .. PngChunk("IHDR", "size"), .. PngChunk("IEND", "")];

        foreach (var (type, file, header) in new[] { ("image/jpeg", JpegWithGps(), 3), ("image/png", png, 8), ("image/webp", webp, 12) })
        {
            for (var length = header; length < file.Length; length++) ImageMetadata.Strip(file[..length], type);
            for (var i = 0; i < 20_000; i++)
            {
                var garbled = (byte[])file.Clone();
                for (var j = 0; j < 3; j++) garbled[random.Next(header, file.Length)] = (byte)random.Next(256);
                ImageMetadata.Strip(garbled, type);
            }
        }
    }

    public static bool Contains(byte[] file, string text) => file.AsSpan().IndexOf(Bytes(text)) >= 0;

    private static byte[] Bytes(string text) => Encoding.ASCII.GetBytes(text);

    private static byte[] Segment(byte marker, byte[] content) =>
        [0xFF, marker, (byte)((content.Length + 2) >> 8), (byte)(content.Length + 2), .. content];

    private static byte[] PngChunk(string type, string content)
    {
        var length = new byte[4];
        BinaryPrimitives.WriteInt32BigEndian(length, content.Length);
        return [.. length, .. Bytes(type), .. Bytes(content), 1, 2, 3, 4]; // the checksum is copied, not checked
    }

    private static byte[] WebpChunk(string type, byte[] content)
    {
        var length = new byte[4];
        BinaryPrimitives.WriteInt32LittleEndian(length, content.Length);
        byte[] padding = content.Length % 2 == 1 ? [0] : [];
        return [.. Bytes(type), .. length, .. content, .. padding];
    }

    private static byte[] Webp(params byte[][] chunks)
    {
        var content = chunks.SelectMany(c => c).ToArray();
        var length = new byte[4];
        BinaryPrimitives.WriteInt32LittleEndian(length, content.Length + 4);
        return [.. "RIFF"u8, .. length, .. "WEBP"u8, .. content];
    }

    private static byte[] OrientationOnly(byte value) =>
        [(byte)'M', (byte)'M', 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, value, 0, 0, 0, 0, 0, 0];

    /// <summary>Exif with a camera orientation, another entry before it, and the secret.</summary>
    private static byte[] Exif(int orientation, bool littleEndian)
    {
        byte[] U16(int v) => littleEndian ? [(byte)v, (byte)(v >> 8)] : [(byte)(v >> 8), (byte)v];
        byte[] U32(int v) => littleEndian ? [.. U16(v), 0, 0] : [0, 0, .. U16(v)];
        return
        [
            .. littleEndian ? "II"u8 : "MM"u8, .. U16(42), .. U32(8), .. U16(2),
            .. U16(0x0110), .. U16(3), .. U32(1), .. U16(7), 0, 0,
            .. U16(0x0112), .. U16(3), .. U32(1), .. U16(orientation), 0, 0,
            .. U32(0), .. Bytes(Secret)
        ];
    }
}
