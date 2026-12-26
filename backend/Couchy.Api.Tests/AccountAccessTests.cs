using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Couchy.Api.Data;
using Couchy.Api.Entities;
using Couchy.Api.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Couchy.Api.Tests;

/// <summary>Who may use the /users endpoints, and what is left of an account after it is deleted.</summary>
public class AccountAccessTests
{
    [Fact]
    public async Task Members_cannot_list_or_add_users()
    {
        await using var api = await TestApi.StartAsync();
        var (_, member) = await api.SignUpAsync("member");

        var list = await member.GetAsync("/api/v1/users");
        var add = await member.PostAsJsonAsync("/api/v1/users", new { username = "extra", email = "e@example.com", password = "x" });

        Assert.Equal(HttpStatusCode.Forbidden, list.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, add.StatusCode);
        Assert.NotEmpty((await list.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("message").GetString()!);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/api/v1/users")).StatusCode);
    }

    [Fact]
    public async Task Members_cannot_change_or_delete_someone_else()
    {
        await using var api = await TestApi.StartAsync();
        var (victimId, victim) = await api.SignUpAsync("victim");
        var (_, attacker) = await api.SignUpAsync("attacker");

        var update = await attacker.PutAsJsonAsync($"/api/v1/users/{victimId}", new { password = "hacked123" });
        var delete = await attacker.DeleteAsync($"/api/v1/users/{victimId}");

        Assert.Equal(HttpStatusCode.Forbidden, update.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LogInAsync(api, "victim")).StatusCode);
    }

    [Fact]
    public async Task Members_can_change_and_delete_their_own_account()
    {
        await using var api = await TestApi.StartAsync();
        var (id, member) = await api.SignUpAsync("member");

        Assert.Equal(HttpStatusCode.NoContent, (await member.PutAsJsonAsync($"/api/v1/users/{id}", new { email = "new@example.com" })).StatusCode);
        Assert.Equal("new@example.com", await api.WithDbAsync(db => db.Users.Select(u => u.Email).SingleAsync()));
        Assert.Equal(HttpStatusCode.NoContent, (await member.DeleteAsync($"/api/v1/users/{id}")).StatusCode);
    }

    [Fact]
    public async Task Admins_can_manage_every_account()
    {
        await using var api = await TestApi.StartAsync();
        var (memberId, _) = await api.SignUpAsync("member");
        var (_, admin) = await api.SignUpAsync("admin", admin: true);

        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/users")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/api/v1/users/{memberId}", new { email = "new@example.com" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/v1/users/{memberId}")).StatusCode);
    }

    [Fact]
    public async Task Deleted_members_are_signed_out_and_cannot_log_in()
    {
        await using var api = await TestApi.StartAsync();
        var (id, member) = await api.SignUpAsync("member");
        await api.AddProfileAsync(id);
        Assert.Equal(HttpStatusCode.OK, (await member.GetAsync("/api/v1/profiles/me")).StatusCode);

        await member.DeleteAsync($"/api/v1/users/{id}");

        Assert.Equal(HttpStatusCode.Unauthorized, (await member.GetAsync("/api/v1/profiles/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await LogInAsync(api, "member")).StatusCode);
    }

    [Fact]
    public async Task Deleted_members_disappear_from_the_site()
    {
        await using var api = await TestApi.StartAsync();
        var (goneId, gone) = await api.SignUpAsync("gone");
        var (staysId, stays) = await api.SignUpAsync("stays");
        var goneProfile = await api.AddProfileAsync(goneId);
        var staysProfile = await api.AddProfileAsync(staysId);
        var photoUrl = await AddPhotoAsync(api, goneProfile);
        var visitor = api.Anonymous();
        Assert.Equal([goneProfile, staysProfile], await SearchAsync(visitor));
        Assert.Equal(HttpStatusCode.OK, (await visitor.GetAsync(photoUrl)).StatusCode);

        await gone.DeleteAsync($"/api/v1/users/{goneId}");

        Assert.Equal([staysProfile], await SearchAsync(visitor));
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.GetAsync($"/api/v1/profiles/{goneProfile}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.GetAsync(photoUrl)).StatusCode);
        var request = await stays.PostAsJsonAsync("/api/v1/messages", new { hostProfileId = goneProfile, initialMessage = "Hi!" });
        Assert.Equal(HttpStatusCode.NotFound, request.StatusCode);
    }

    [Fact]
    public async Task An_old_token_does_not_work_for_the_next_owner_of_the_username()
    {
        await using var api = await TestApi.StartAsync();
        var (id, first) = await api.SignUpAsync("popular");
        await first.PutAsJsonAsync($"/api/v1/users/{id}", new { username = "renamed", email = "renamed@example.com" });
        var (nextId, _) = await api.SignUpAsync("popular");
        await api.AddProfileAsync(nextId);

        Assert.Equal(HttpStatusCode.Unauthorized, (await first.GetAsync("/api/v1/profiles/me")).StatusCode);
    }

    [Fact]
    public async Task Changing_the_password_ends_every_session()
    {
        await using var api = await TestApi.StartAsync();
        var (id, member) = await api.SignUpAsync("member");
        await api.AddProfileAsync(id);

        var change = await member.PutAsJsonAsync($"/api/v1/users/{id}", new { password = "a new password" });

        Assert.Equal(HttpStatusCode.NoContent, change.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await member.GetAsync("/api/v1/profiles/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await LogInAsync(api, "member")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LogInAsync(api, "member", "a new password")).StatusCode);
    }

    [Fact]
    public async Task Sessions_last_a_week()
    {
        await using var api = await TestApi.StartAsync();
        var (_, member) = await api.SignUpAsync("member");

        var token = new JwtSecurityTokenHandler().ReadJwtToken(member.DefaultRequestHeaders.Authorization!.Parameter);

        Assert.InRange(token.ValidTo - DateTime.UtcNow, TimeSpan.FromDays(6.9), TimeSpan.FromDays(7));
    }

    [Theory]
    [InlineData("", "new@example.com", "Test12345!")]
    [InlineData("new", "not-an-email", "Test12345!")]
    [InlineData("new", "two@at@example.com", "Test12345!")]
    [InlineData("new", "new@example.com", "7 chars")]
    [InlineData("new", "new@example.com", null)]
    public async Task Bad_account_details_are_refused_everywhere(string? username, string? email, string? password)
    {
        await using var api = await TestApi.StartAsync();
        var (_, admin) = await api.SignUpAsync("admin", admin: true);
        var details = new { username, email, password };

        Assert.Equal(HttpStatusCode.BadRequest, (await api.Anonymous().PostAsJsonAsync("/api/v1/auth/register", details)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/v1/users", details)).StatusCode);
        Assert.Equal(1, await api.WithDbAsync(db => db.Users.CountAsync()));
    }

    [Theory]
    [InlineData("{\"username\":\" \"}", HttpStatusCode.BadRequest)]
    [InlineData("{\"email\":\"nope\"}", HttpStatusCode.BadRequest)]
    [InlineData("{\"password\":\"short\"}", HttpStatusCode.BadRequest)]
    [InlineData("{\"username\":\"other\"}", HttpStatusCode.Conflict)]
    [InlineData("{\"email\":\"other@example.com\"}", HttpStatusCode.Conflict)]
    public async Task Bad_changes_are_refused(string body, HttpStatusCode expected)
    {
        await using var api = await TestApi.StartAsync();
        await api.SignUpAsync("other");
        var (id, member) = await api.SignUpAsync("member");

        var response = await member.PutAsync($"/api/v1/users/{id}", new StringContent(body, Encoding.UTF8, "application/json"));

        Assert.Equal(expected, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LogInAsync(api, "member")).StatusCode);
    }

    [Fact]
    public async Task Spaces_around_the_username_and_email_are_dropped()
    {
        await using var api = await TestApi.StartAsync();
        var response = await api.Anonymous().PostAsJsonAsync("/api/v1/auth/register",
            new { username = " member ", email = " member@example.com ", password = TestApi.Password });

        response.EnsureSuccessStatusCode();
        var user = await api.WithDbAsync(db => db.Users.SingleAsync());
        Assert.Equal(("member", "member@example.com"), (user.Username, user.Email));
    }

    [Fact]
    public async Task Uploaded_photos_are_served_without_metadata()
    {
        await using var api = await TestApi.StartAsync();
        var (id, member) = await api.SignUpAsync("member");
        await api.AddProfileAsync(id);
        var file = new ByteArrayContent(ImageMetadataTests.JpegWithGps());
        file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");

        var upload = await member.PutAsync("/api/v1/profiles/me/avatar", new MultipartFormDataContent { { file, "file", "home.jpg" } });

        upload.EnsureSuccessStatusCode();
        var url = (await upload.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("url").GetString();
        var served = await api.Anonymous().GetByteArrayAsync(url);
        Assert.False(ImageMetadataTests.Contains(served, ImageMetadataTests.Secret));
    }

    [Fact]
    public async Task Photos_stored_before_the_fix_are_cleaned_once()
    {
        await using var api = await TestApi.StartAsync();
        var (id, _) = await api.SignUpAsync("member");
        await AddPhotoAsync(api, await api.AddProfileAsync(id));

        var photo = await api.WithDbAsync(async db =>
        {
            PhotoCleanup.Apply(db, NullLogger.Instance);
            return await db.ProfilePhotos.AsNoTracking().SingleAsync();
        });

        Assert.True(photo.MetadataStripped);
        Assert.False(ImageMetadataTests.Contains(photo.Data, ImageMetadataTests.Secret));
    }

    private static Task<HttpResponseMessage> LogInAsync(TestApi api, string username, string password = TestApi.Password) =>
        api.Anonymous().PostAsJsonAsync("/api/v1/auth/login", new { username, password });

    private static async Task<List<long>> SearchAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<JsonElement>("/api/v1/profiles/search"))
            .EnumerateArray().Select(p => p.GetProperty("profileId").GetInt64()).ToList();

    /// <summary>Stores a photo the way it was done before uploads were cleaned.</summary>
    private static Task<string> AddPhotoAsync(TestApi api, long profileId) => api.WithDbAsync(async db =>
    {
        var photo = new ProfilePhoto
        {
            PhotoId = Guid.NewGuid(), ProfileId = profileId, ContentType = "image/jpeg", Data = ImageMetadataTests.JpegWithGps()
        };
        db.ProfilePhotos.Add(photo);
        await db.SaveChangesAsync();
        return $"/api/v1/photos/{photo.PhotoId}";
    });
}
