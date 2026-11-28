using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Cafe.Api.Tests.Support;

namespace Cafe.Api.Tests;

public sealed class OrderTests : IClassFixture<CafeFactory>
{
    private readonly CafeFactory _factory;
    private readonly HttpClient _client;

    public OrderTests(CafeFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Order_total_adds_oat_milk_and_extra_shot_per_cup()
    {
        var response = await _client.PostAsJsonAsync("/api/orders", new
        {
            lines = new object[]
            {
                new { sku = "flat-white", quantity = 2, milk = "oat", extraShot = true },
                new { sku = "cappuccino", quantity = 1, milk = "regular", extraShot = false },
                new { sku = "cinnamon-bun", quantity = 3 }
            }
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var order = await response.Content.ReadFromJsonAsync<JsonElement>();
        // (42 + 6 + 8) * 2 + 40 + 36 * 3
        Assert.Equal(260m, order.GetProperty("total").GetDecimal());
        Assert.Equal("received", order.GetProperty("status").GetString());
        Assert.Equal(3, order.GetProperty("lines").GetArrayLength());
        Assert.False(string.IsNullOrWhiteSpace(order.GetProperty("id").GetString()));
        Assert.Equal($"/api/orders/{order.GetProperty("id").GetString()}", response.Headers.Location?.ToString());
    }

    [Theory]
    [InlineData("espresso", 1, null, false, 28)]
    [InlineData("espresso", 2, null, true, 72)]
    [InlineData("flat-white", 1, "oat", false, 48)]
    [InlineData("matcha-latte", 1, "oat", true, 58)]
    [InlineData("oat-latte", 1, "oat", false, 48)]
    public async Task Single_line_totals_follow_the_price_list(string sku, int quantity, string? milk, bool extraShot, int expected)
    {
        var response = await _client.PostAsJsonAsync("/api/orders", new { lines = new[] { new { sku, quantity, milk, extraShot } } });

        var order = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(expected, order.GetProperty("total").GetDecimal());
    }

    [Theory]
    [InlineData("gingerbread-latte", 58)]
    [InlineData("spiced-orange-mocha", 62)]
    public async Task Seasonal_items_can_be_ordered_while_winter_campaign_is_active(string sku, int expected)
    {
        var campaign = await _client.PutAsJsonAsync("/api/campaigns/winter", new { active = true });
        Assert.Equal(HttpStatusCode.OK, campaign.StatusCode);

        var response = await _client.PostAsJsonAsync("/api/orders", new
        {
            lines = new[] { new { sku, quantity = 1, milk = "regular", extraShot = false } }
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var order = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(expected, order.GetProperty("total").GetDecimal());
        Assert.Equal(expected, order.GetProperty("lines")[0].GetProperty("lineTotal").GetDecimal());
    }

    [Fact]
    public async Task Order_status_progresses_with_elapsed_time()
    {
        var created = await _client.PostAsJsonAsync("/api/orders", new { lines = new[] { new { sku = "flat-white", quantity = 1 } } });
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString();

        var seen = new List<string>();
        foreach (var step in new[] { 0, 3, 3, 3, 4 })
        {
            _factory.Time.Advance(TimeSpan.FromSeconds(step));
            var order = await _client.GetFromJsonAsync<JsonElement>($"/api/orders/{id}");
            seen.Add(order.GetProperty("status").GetString()!);
        }

        Assert.Equal(["received", "grinding", "brewing", "pouring", "ready"], seen);
    }

    [Fact]
    public async Task Unknown_order_returns_not_found()
    {
        var response = await _client.GetAsync("/api/orders/ffffff");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData("""{ "lines": [] }""")]
    [InlineData("""{ "lines": [ { "sku": "not-on-the-menu", "quantity": 1 } ] }""")]
    [InlineData("""{ "lines": [ { "sku": "espresso", "quantity": 0 } ] }""")]
    [InlineData("""{ "lines": [ { "sku": "oat-latte", "quantity": 1, "milk": "almond" } ] }""")]
    public async Task Invalid_orders_are_rejected_with_a_validation_problem(string body)
    {
        var response = await _client.PostAsync("/api/orders", new StringContent(body, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
