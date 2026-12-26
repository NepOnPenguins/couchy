using System.Text.RegularExpressions;
using Couchy.Api.Common;

namespace Couchy.Api.Services;

/// <summary>
/// What a username, email and password must look like, wherever they are set. The web app checks
/// the same rules (frontend/src/auth/validation.ts), but anyone can call the API directly.
/// </summary>
public static partial class AccountRules
{
    public const int PasswordMinLength = 8;

    // The longest address that email can be delivered to.
    private const int EmailMaxLength = 254;

    /// <returns>The username without spaces around it.</returns>
    public static string CheckUsername(string? username)
    {
        if (string.IsNullOrWhiteSpace(username))
            throw ApiException.BadRequest("Username is required");
        return username.Trim();
    }

    /// <returns>The email without spaces around it.</returns>
    public static string CheckEmail(string? email)
    {
        email = email?.Trim();
        if (string.IsNullOrEmpty(email))
            throw ApiException.BadRequest("Email is required");
        if (email.Length > EmailMaxLength || !EmailPattern().IsMatch(email))
            throw ApiException.BadRequest("Email is not valid");
        return email;
    }

    public static string CheckPassword(string? password)
    {
        if (string.IsNullOrEmpty(password))
            throw ApiException.BadRequest("Password is required");
        if (password.Length < PasswordMinLength)
            throw ApiException.BadRequest($"Password must be at least {PasswordMinLength} characters");
        return password;
    }

    // Only the shape: something@something.something. Whether it exists, only sending an email can tell.
    [GeneratedRegex(@"^[^\s@]+@[^\s@]+\.[^\s@]+\z")]
    private static partial Regex EmailPattern();
}
