using System.Globalization;
using System.Text;

namespace Couchy.Api.Services;

/// <summary>
/// Folds the ways people write the same place, so that searching "istanbul" finds "İstanbul" and
/// "sao paulo" finds "São Paulo". Profiles store the keys of their city and district (city_key and
/// district_key). After changing the rules, the stored keys must be made again.
/// </summary>
public static class PlaceKey
{
    /// <returns>Lower case letters and digits without accents, words separated by one space; null when nothing is left.</returns>
    public static string? Of(string? name)
    {
        if (name == null) return null;

        var key = new StringBuilder(name.Length);
        // FormD splits a letter from its accents: "ş" becomes "s" and a cedilla.
        foreach (var c in name.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;

            if (char.IsLetterOrDigit(c)) key.Append(WithoutStroke(char.ToLowerInvariant(c)));
            else if (key.Length > 0 && key[^1] != ' ') key.Append(' ');
        }

        var result = key.ToString().TrimEnd();
        return result.Length == 0 ? null : result;
    }

    // Letters that Unicode does not split into a letter and an accent.
    private static string WithoutStroke(char c) => c switch
    {
        'ı' => "i",
        'ø' => "o",
        'ł' => "l",
        'đ' => "d",
        'ß' => "ss",
        'æ' => "ae",
        'œ' => "oe",
        _ => c.ToString()
    };
}
