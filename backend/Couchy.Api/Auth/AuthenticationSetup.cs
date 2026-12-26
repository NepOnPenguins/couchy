using System.Security.Claims;
using Couchy.Api.Data;
using Couchy.Api.Enums;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace Couchy.Api.Auth;

/// <summary>
/// JWT bearer authentication. The token says who the user is; the database is asked on every
/// request whether that account is still active, has the same password and what its role is, so
/// deleting an account or changing its password or role takes effect at once instead of when the
/// token expires.
/// </summary>
public static class AuthenticationSetup
{
    public const string UserIdClaim = "uid";
    public const string PasswordClaim = "pwd";
    public const string RoleClaim = "role";

    public static IServiceCollection AddCouchyAuthentication(this IServiceCollection services, JwtSettings jwtSettings)
    {
        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                // Keep the claim names from the token ("sub") instead of the long Microsoft names.
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = false,
                    ValidateAudience = false,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(jwtSettings.GetKeyBytes()),
                    ClockSkew = TimeSpan.Zero,
                    NameClaimType = "sub", // User.Identity.Name == username
                    RoleClaimType = RoleClaim // for [Authorize(Roles = "...")]
                };
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = CheckAccountAsync,
                    // [Authorize(Roles = "...")] refused the user: answer like every other error.
                    OnForbidden = context => context.Response.WriteAsJsonAsync(new { message = "You are not allowed to do this" })
                };
            });

        services.AddAuthorization();
        return services;
    }

    private static async Task CheckAccountAsync(TokenValidatedContext context)
    {
        var identity = context.Principal?.Identity as ClaimsIdentity;
        if (!long.TryParse(identity?.FindFirst(UserIdClaim)?.Value, out var userId))
        {
            context.Fail("The token has no user id");
            return;
        }

        var db = context.HttpContext.RequestServices.GetRequiredService<CouchyDbContext>();
        var user = await db.Users.AsNoTracking()
            .Where(u => u.UserId == userId)
            .Select(u => new { u.Username, u.Password, u.Role, u.Status })
            .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

        // The name must still match too: after a rename, someone else can take the old username,
        // and the old token must not work as theirs.
        if (user == null || user.Status != UserStatus.ACTIVE || user.Username != identity!.Name)
        {
            context.Fail("The account is not active");
            return;
        }

        if (identity.FindFirst(PasswordClaim)?.Value != PasswordHasher.Fingerprint(user.Password))
        {
            context.Fail("The password was changed after this token was issued");
            return;
        }

        identity.AddClaim(new Claim(RoleClaim, user.Role.ToString()));
    }
}
