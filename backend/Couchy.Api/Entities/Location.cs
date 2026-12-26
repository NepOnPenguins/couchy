namespace Couchy.Api.Entities;

public class Location
{
    public string? Country { get; set; }
    public string? City { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string? District { get; set; }

    // City and district as search compares them (see PlaceKey).
    public string? CityKey { get; set; }
    public string? DistrictKey { get; set; }
}
