using System.Text;
using Couchy.Api.Services;

namespace Couchy.Api.Tests;

public class ImageFormatTests
{
    [Fact]
    public void Recognizes_jpeg_png_and_webp()
    {
        Assert.Equal("image/jpeg", ImageFormat.Detect(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00 }));
        Assert.Equal("image/png", ImageFormat.Detect(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00 }));
        Assert.Equal("image/webp", ImageFormat.Detect(Encoding.ASCII.GetBytes("RIFF\u0010\0\0\0WEBPVP8 ")));
    }

    [Theory]
    [InlineData("<html><script>alert(1)</script></html>")]
    [InlineData("GIF89a")]
    [InlineData("RIFF....WAVE")]
    [InlineData("")]
    public void Rejects_anything_else(string content)
    {
        Assert.Null(ImageFormat.Detect(Encoding.ASCII.GetBytes(content)));
    }
}
