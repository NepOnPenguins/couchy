using System.Text;
using Couchy.Api.Services;

namespace Couchy.Api.Tests;

public class LocationFuzzerTests
{
    private static readonly LocationFuzzer Fuzzer = new(Encoding.UTF8.GetBytes("test-secret-for-location-fuzzer"));

    // Kadıköy, İstanbul
    private const double Latitude = 40.9909;
    private const double Longitude = 29.0303;

    // Rounding to 5 decimals can move the point by about a metre.
    private const double ToleranceMeters = 2;

    [Fact]
    public void Approximate_point_is_not_the_real_point_but_stays_within_the_max_offset()
    {
        for (long userId = 1; userId <= 1000; userId++)
        {
            var (lat, lng) = Fuzzer.Approximate(userId, Latitude, Longitude);
            var distance = DistanceMeters(Latitude, Longitude, lat, lng);

            Assert.InRange(distance,
                LocationFuzzer.MinOffsetMeters - ToleranceMeters,
                LocationFuzzer.MaxOffsetMeters + ToleranceMeters);
        }
    }

    [Fact]
    public void Real_point_is_always_inside_the_circle_that_clients_draw()
    {
        Assert.True(LocationFuzzer.MaxOffsetMeters < LocationFuzzer.DisplayRadiusMeters);
    }

    [Fact]
    public void Same_user_and_place_always_gives_the_same_point()
    {
        var first = Fuzzer.Approximate(42, Latitude, Longitude);
        var second = Fuzzer.Approximate(42, Latitude, Longitude);

        Assert.Equal(first, second);
    }

    [Fact]
    public void Different_users_at_the_same_place_get_different_points()
    {
        var points = Enumerable.Range(1, 50)
            .Select(id => Fuzzer.Approximate(id, Latitude, Longitude))
            .Distinct()
            .Count();

        Assert.Equal(50, points);
    }

    [Fact]
    public void Offset_depends_on_the_secret()
    {
        var other = new LocationFuzzer(Encoding.UTF8.GetBytes("a-different-secret"));

        Assert.NotEqual(
            Fuzzer.Approximate(42, Latitude, Longitude),
            other.Approximate(42, Latitude, Longitude));
    }

    [Theory]
    [InlineData(89.999, 0)]
    [InlineData(-89.999, 0)]
    [InlineData(0, 179.999)]
    [InlineData(0, -179.999)]
    public void Result_stays_valid_near_the_poles_and_the_date_line(double latitude, double longitude)
    {
        for (long userId = 1; userId <= 200; userId++)
        {
            var (lat, lng) = Fuzzer.Approximate(userId, latitude, longitude);

            Assert.InRange(lat, -90, 90);
            Assert.InRange(lng, -180, 180);
            Assert.True(DistanceMeters(latitude, longitude, lat, lng) <= LocationFuzzer.MaxOffsetMeters + ToleranceMeters);
        }
    }

    /// <summary>Great-circle distance (haversine).</summary>
    private static double DistanceMeters(double lat1, double lng1, double lat2, double lng2)
    {
        const double earthRadius = 6_371_000;
        static double Rad(double d) => d * Math.PI / 180;

        var dLat = Rad(lat2 - lat1);
        var dLng = Rad(lng2 - lng1);
        var a = Math.Pow(Math.Sin(dLat / 2), 2)
                + Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Pow(Math.Sin(dLng / 2), 2);

        return 2 * earthRadius * Math.Asin(Math.Min(1, Math.Sqrt(a)));
    }
}
