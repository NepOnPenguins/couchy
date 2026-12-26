using Couchy.Api.Services;

namespace Couchy.Api.Tests;

public class PlaceKeyTests
{
    [Theory]
    [InlineData("istanbul", "istanbul", "Istanbul", "İstanbul", "ISTANBUL", "İSTANBUL", " ıstanbul ")]
    [InlineData("eskisehir", "Eskişehir", "ESKİŞEHİR", "eskisehir")]
    [InlineData("sao paulo", "São Paulo", "Sao  Paulo", "SÃO PAULO")]
    [InlineData("saint denis", "Saint-Denis", "saint denis")]
    [InlineData("lodz", "Łódź", "lodz")]
    [InlineData("東京", "東京")]
    public void Spellings_of_one_place_get_the_same_key(string expected, params string[] names)
    {
        Assert.All(names, name => Assert.Equal(expected, PlaceKey.Of(name)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    [InlineData("-")]
    public void Nothing_to_compare_gives_no_key(string? name)
    {
        Assert.Null(PlaceKey.Of(name));
    }
}
