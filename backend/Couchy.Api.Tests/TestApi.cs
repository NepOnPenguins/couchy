using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Couchy.Api.Auth;
using Couchy.Api.Controllers;
using Couchy.Api.Data;
using Couchy.Api.Dtos;
using Couchy.Api.Entities;
using Couchy.Api.Enums;
using Couchy.Api.Middleware;
using Couchy.Api.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Couchy.Api.Tests;

/// <summary>
/// Runs the API's controllers, services and authentication on a free local port, with an
/// in-memory SQLite database instead of PostgreSQL. One per test, so tests do not share data.
/// </summary>
public sealed class TestApi : IAsyncDisposable
{
    public const string Password = "Test12345!";

    private readonly WebApplication _app;
    private readonly SqliteConnection _keepAlive;

    private TestApi(WebApplication app, SqliteConnection keepAlive)
    {
        _app = app;
        _keepAlive = keepAlive;
    }

    public static async Task<TestApi> StartAsync()
    {
        // The database exists as long as one connection to it is open.
        var connectionString = $"Data Source={Guid.NewGuid():N};Mode=Memory;Cache=Shared";
        var keepAlive = new SqliteConnection(connectionString);
        await keepAlive.OpenAsync();

        var jwtSettings = new JwtSettings { Secret = Convert.ToBase64String(new byte[32]) };
        var builder = WebApplication.CreateBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Services.AddDbContext<CouchyDbContext>(options => options.UseSqlite(connectionString));
        builder.Services.AddSingleton(jwtSettings);
        builder.Services.AddSingleton<JwtService>();
        builder.Services.AddSingleton(new LocationFuzzer(jwtSettings.GetKeyBytes()));
        builder.Services.AddScoped<AuthService>();
        builder.Services.AddScoped<ProfileService>();
        builder.Services.AddScoped<PhotoService>();
        builder.Services.AddScoped<StayRequestService>();
        builder.Services.AddScoped<UserService>();
        builder.Services.AddCouchyAuthentication(jwtSettings);
        builder.Services.AddControllers().AddApplicationPart(typeof(UsersController).Assembly)
            .AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

        var app = builder.Build();
        app.UseMiddleware<ExceptionMiddleware>();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapControllers();

        var api = new TestApi(app, keepAlive);
        await api.WithDbAsync(db => db.Database.EnsureCreatedAsync());
        await app.StartAsync();
        return api;
    }

    /// <summary>A client without a token.</summary>
    public HttpClient Anonymous() => new() { BaseAddress = new Uri(_app.Urls.First()) };

    /// <summary>Signs up a member and returns their id with a client that sends their token.</summary>
    public async Task<(long UserId, HttpClient Client)> SignUpAsync(string username, bool admin = false)
    {
        var client = Anonymous();
        var response = await client.PostAsJsonAsync("/api/v1/auth/register",
            new { username, email = $"{username}@example.com", password = Password });
        response.EnsureSuccessStatusCode();
        var token = (await response.Content.ReadFromJsonAsync<AuthenticationResponse>())!.Token;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var userId = await WithDbAsync(async db =>
        {
            var user = await db.Users.SingleAsync(u => u.Username == username);
            if (admin) user.Role = Role.ROLE_ADMIN;
            await db.SaveChangesAsync();
            return user.UserId;
        });
        return (userId, client);
    }

    public Task<long> AddProfileAsync(long userId) => WithDbAsync(async db =>
    {
        var profile = new Profile { UserId = userId, FirstName = "Deniz", Location = new Location { City = "Izmir" } };
        db.Profiles.Add(profile);
        await db.SaveChangesAsync();
        return profile.ProfileId;
    });

    public async Task<T> WithDbAsync<T>(Func<CouchyDbContext, Task<T>> action)
    {
        using var scope = _app.Services.CreateScope();
        return await action(scope.ServiceProvider.GetRequiredService<CouchyDbContext>());
    }

    public async ValueTask DisposeAsync()
    {
        await _app.DisposeAsync();
        await _keepAlive.DisposeAsync();
    }
}
