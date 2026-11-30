using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace Couchy.Api.Services;

/// <summary>
/// Turns the point a user picked on the map into an approximate one, so the real
/// location is never stored or returned by the API.
///
/// The point is moved between <see cref="MinOffsetMeters"/> and <see cref="MaxOffsetMeters"/>
/// in a direction and distance that are fixed per user (derived from the user id and a
/// server secret). Saving the same place again gives the same approximate point, so
/// collecting many saves and averaging them does not reveal the real one.
///
/// Clients draw a circle of <see cref="DisplayRadiusMeters"/> around the approximate point.
/// The shift is never larger than <see cref="MaxOffsetMeters"/>, so the real location is
/// always inside that circle, but the centre of the circle is not the real location.
/// </summary>
public class LocationFuzzer
{
    public const double MinOffsetMeters = 300;
    public const double MaxOffsetMeters = 1000;
    public const int DisplayRadiusMeters = 3000;

    private const double MetersPerDegreeLatitude = 111_320;

    private readonly byte[] _key;

    /// <param name="secret">Server secret. A purpose-specific key is derived from it,
    /// so the same secret can safely be shared with other features (e.g. JWT signing).</param>
    public LocationFuzzer(byte[] secret)
    {
        _key = HMACSHA256.HashData(secret, Encoding.UTF8.GetBytes("couchy:location-offset:v1"));
    }

    public (double Latitude, double Longitude) Approximate(long userId, double latitude, double longitude)
    {
        var (bearing, distance) = OffsetFor(userId);

        var northMeters = distance * Math.Cos(bearing);
        var eastMeters = distance * Math.Sin(bearing);

        // Equirectangular approximation: accurate to well under a metre at these distances.
        // Near the poles a degree of longitude gets very short, so the divisor is floored.
        var metersPerDegreeLongitude = MetersPerDegreeLatitude * Math.Max(Math.Cos(ToRadians(latitude)), 0.01);

        var approxLatitude = Math.Clamp(latitude + northMeters / MetersPerDegreeLatitude, -90, 90);
        var approxLongitude = WrapLongitude(longitude + eastMeters / metersPerDegreeLongitude);

        // 5 decimals is about 1 m: enough for a map, and it hides the floating-point noise.
        return (Math.Round(approxLatitude, 5), Math.Round(approxLongitude, 5));
    }

    private (double BearingRadians, double DistanceMeters) OffsetFor(long userId)
    {
        Span<byte> input = stackalloc byte[sizeof(long)];
        BinaryPrimitives.WriteInt64LittleEndian(input, userId);
        var hash = HMACSHA256.HashData(_key, input);

        var u1 = BinaryPrimitives.ReadUInt32LittleEndian(hash.AsSpan(0, 4)) / (double)uint.MaxValue;
        var u2 = BinaryPrimitives.ReadUInt32LittleEndian(hash.AsSpan(4, 4)) / (double)uint.MaxValue;

        var bearing = u1 * 2 * Math.PI;

        // Uniform over the area of the ring between the min and max offset
        // (taking the square root stops points from bunching up near the inner edge).
        const double min2 = MinOffsetMeters * MinOffsetMeters;
        const double max2 = MaxOffsetMeters * MaxOffsetMeters;
        var distance = Math.Sqrt(min2 + u2 * (max2 - min2));

        return (bearing, distance);
    }

    private static double ToRadians(double degrees) => degrees * Math.PI / 180;

    private static double WrapLongitude(double longitude) => ((longitude + 540) % 360) - 180;
}
