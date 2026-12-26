namespace Couchy.Api.Auth;

/// <summary>Bound from the "Jwt" section of appsettings.json.</summary>
public class JwtSettings
{
    public string Secret { get; set; } = string.Empty;

    public int ExpirationMinutes { get; set; } = 7 * 24 * 60; // 7 days

    // The secret is stored as Base64 so it can hold any bytes, not just printable text.
    public byte[] GetKeyBytes() => Convert.FromBase64String(Secret);
}
