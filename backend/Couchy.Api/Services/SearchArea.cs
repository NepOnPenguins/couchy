using System.Globalization;
using Couchy.Api.Common;

namespace Couchy.Api.Services;

/// <summary>
/// A rectangle on the map that a search covers. Searching by area finds people in every district of
/// a city, also those whose profile names only the district ("Kadıköy" for İstanbul).
/// </summary>
public record SearchArea(double West, double South, double East, double North)
{
    /// <summary>Reads "west,south,east,north" in degrees.</summary>
    /// <returns>The area, or null when the text is empty.</returns>
    public static SearchArea? Parse(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;

        var parts = text.Split(',');
        var numbers = new double[4];
        var valid = parts.Length == 4;
        for (var i = 0; valid && i < 4; i++)
            valid = double.TryParse(parts[i], NumberStyles.Float, CultureInfo.InvariantCulture, out numbers[i])
                    && double.IsFinite(numbers[i]);

        var area = new SearchArea(numbers[0], numbers[1], numbers[2], numbers[3]);
        if (!valid || area.West > area.East || area.South > area.North)
            throw ApiException.BadRequest("Area must be west,south,east,north in degrees");
        return area;
    }

    /// <summary>The same area, larger by this many degrees on every side.</summary>
    public SearchArea Grow(double degrees) =>
        new(West - degrees, South - degrees, East + degrees, North + degrees);
}
