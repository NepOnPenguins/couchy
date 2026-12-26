using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Couchy.Api.Data;
using Couchy.Api.Entities;

namespace Couchy.Api.Tests;

public class SearchTests
{
    [Theory]
    [InlineData("istanbul", "moda", "fatih")]
    [InlineData("İSTANBUL", "moda", "fatih")]
    [InlineData("kadikoy", "moda")]
    [InlineData("Kadıköy", "moda")]
    [InlineData("izmir", "konak")]
    [InlineData("ist")]
    [InlineData("?")]
    [InlineData(" ", "moda", "fatih", "konak")]
    public async Task Finds_people_by_city_or_district_however_it_is_written(string search, params string[] expected)
    {
        await using var api = await TestApi.StartAsync();
        await AddMemberAsync(api, "moda", "İstanbul", "Kadıköy");
        await AddMemberAsync(api, "fatih", "Istanbul", null);
        await AddMemberAsync(api, "konak", "Konak", "İzmir"); // how İzmir used to be saved

        var found = await api.Anonymous().GetFromJsonAsync<JsonElement>($"/api/v1/profiles/search?city={Uri.EscapeDataString(search)}");

        Assert.Equal(expected, found.EnumerateArray().Select(p => p.GetProperty("username").GetString()));
    }

    [Fact]
    public async Task Moving_to_another_city_changes_where_someone_is_found()
    {
        await using var api = await TestApi.StartAsync();
        var member = await AddMemberAsync(api, "mover", "Berlin", "Kreuzberg");

        var move = await member.PatchAsJsonAsync("/api/v1/profiles/edit/home", new { location = Place("Łódź", null) });

        move.EnsureSuccessStatusCode();
        Assert.Equal(0, await CountAsync(api, "berlin"));
        Assert.Equal(0, await CountAsync(api, "kreuzberg"));
        Assert.Equal(1, await CountAsync(api, "lodz"));
    }

    [Fact]
    public async Task Profiles_from_before_search_keys_become_searchable()
    {
        await using var api = await TestApi.StartAsync();
        var (userId, _) = await api.SignUpAsync("old");
        await api.WithDbAsync(async db =>
        {
            db.Profiles.Add(new Profile { UserId = userId, Location = new Location { City = "Fatih", District = "İstanbul" } });
            return await db.SaveChangesAsync();
        });
        Assert.Equal(0, await CountAsync(api, "istanbul"));

        await api.WithDbAsync(db =>
        {
            DatabaseSetup.FillPlaceKeys(db);
            return Task.FromResult(0);
        });

        Assert.Equal(1, await CountAsync(api, "istanbul"));
        Assert.Equal(1, await CountAsync(api, "fatih"));
    }

    [Fact]
    public async Task An_area_finds_everyone_in_the_city_whatever_their_profile_calls_it()
    {
        await using var api = await TestApi.StartAsync();
        await AddMemberAsync(api, "mert", "Kadıköy", null); // no mention of İstanbul
        await AddMemberAsync(api, "sarp", "Istanbul", "Beyoğlu");
        await AddMemberAsync(api, "silivri", "Istanbul", "Silivri", 41.07, 28.25); // outside the area, same city
        await AddMemberAsync(api, "namesake", "Istanbul", null, 10.0, 10.0); // another place with this name
        await AddMemberAsync(api, "izmir", "İzmir", null, 38.4, 27.1);

        const string istanbul = "area=28.68,40.79,29.28,41.24";
        Assert.Equal(["mert", "sarp", "silivri"], await UsernamesAsync(api, $"city=istanbul&{istanbul}"));
        Assert.Equal(["mert", "sarp"], await UsernamesAsync(api, istanbul));
    }

    [Theory]
    [InlineData("1,2,3")]
    [InlineData("a,b,c,d")]
    [InlineData("NaN,0,1,1")]
    [InlineData("5,0,1,1")]
    public async Task Refuses_an_area_it_cannot_read(string area)
    {
        await using var api = await TestApi.StartAsync();
        var response = await api.Anonymous().GetAsync($"/api/v1/profiles/search?area={area}");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private static async Task<IEnumerable<string?>> UsernamesAsync(TestApi api, string query) =>
        (await api.Anonymous().GetFromJsonAsync<JsonElement>($"/api/v1/profiles/search?{query}"))
        .EnumerateArray().Select(p => p.GetProperty("username").GetString()).ToList();

    private static async Task<int> CountAsync(TestApi api, string city) =>
        (await api.Anonymous().GetFromJsonAsync<JsonElement>($"/api/v1/profiles/search?city={city}")).GetArrayLength();

    private static async Task<HttpClient> AddMemberAsync(
        TestApi api, string username, string city, string? district, double latitude = 41.0, double longitude = 29.0)
    {
        var (_, client) = await api.SignUpAsync(username);
        var response = await client.PostAsJsonAsync("/api/v1/profiles/me/create", new
        {
            firstName = username, lastName = "Test", languages = "Turkish", hostingStatus = "CAN_HOST", meetingStatus = "CAN_MEET",
            about = "I like slow mornings long walks good food and new people", location = Place(city, district, latitude, longitude)
        });
        response.EnsureSuccessStatusCode();
        return client;
    }

    private static object Place(string city, string? district, double latitude = 41.0, double longitude = 29.0) =>
        new { country = "Somewhere", city, district, latitude, longitude };
}
