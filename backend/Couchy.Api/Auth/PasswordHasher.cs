using System.Security.Cryptography;
using System.Text;

namespace Couchy.Api.Auth;

/// <summary>
/// BCrypt: a deliberately slow, salted hash, so stolen hashes are hard to crack.
/// </summary>
public static class PasswordHasher
{
    public static string Hash(string password) => BCrypt.Net.BCrypt.HashPassword(password);

    /// <summary>
    /// Changes whenever the password does. Safe to put in a token: it is a hash of the salted
    /// BCrypt hash, so it says nothing about the password.
    /// </summary>
    public static string Fingerprint(string hash) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(hash)), 0, 8);

    public static bool Verify(string password, string hash)
    {
        try
        {
            return BCrypt.Net.BCrypt.Verify(password, hash);
        }
        catch (BCrypt.Net.SaltParseException)
        {
            // The stored value is not a BCrypt hash (for example an old plain-text password).
            return false;
        }
    }
}
