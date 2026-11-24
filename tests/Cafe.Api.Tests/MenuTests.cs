using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Cafe.Api.Tests.Support;

namespace Cafe.Api.Tests;

public sealed class MenuTests : IClassFixture<CafeFactory>
{
    private static readonly string[] EverydaySkus =
    [
        "espresso", "flat-white", "cappuccino", "oat-latte", "cold-brew", "matcha-latte", "cinnamon-bun"
    ];

    private readonly HttpClient _client;

    public MenuTests(CafeFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Menu_lists_the_everyday_items_with_prices_in_dkk()
    {
        var menu = await _client.GetFromJsonAsync<JsonElement>("/api/menu");

        Assert.Equal("DKK", menu.GetProperty("currency").GetString());
        Assert.False(menu.GetProperty("winterActive").GetBoolean());

        var items = menu.GetProperty("items").EnumerateArray().ToList();
        Assert.Equal(EverydaySkus.OrderBy(s => s), items.Select(i => i.GetProperty("sku").GetString()!).OrderBy(s => s));
        Assert.All(items, i =>
        {
            Assert.False(i.GetProperty("seasonal").GetBoolean());
            Assert.True(i.GetProperty("priceDkk").GetDecimal() > 0);
        });
    }

    [Fact]
    public async Task Winter_switch_adds_and_removes_the_seasonal_items()
    {
        await using var factory = new CafeFactory();
        var client = factory.CreateClient();

        var on = await client.PutAsJsonAsync("/api/campaigns/winter", new { active = true });
        Assert.Equal(HttpStatusCode.OK, on.StatusCode);

        var withWinter = await client.GetFromJsonAsync<JsonElement>("/api/menu");
        Assert.True(withWinter.GetProperty("winterActive").GetBoolean());
        Assert.Contains(withWinter.GetProperty("items").EnumerateArray(), i => i.GetProperty("seasonal").GetBoolean());

        await client.PutAsJsonAsync("/api/campaigns/winter", new { active = false });

        var without = await client.GetFromJsonAsync<JsonElement>("/api/menu");
        Assert.DoesNotContain(without.GetProperty("items").EnumerateArray(), i => i.GetProperty("seasonal").GetBoolean());
    }
}
