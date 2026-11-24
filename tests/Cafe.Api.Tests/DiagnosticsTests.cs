using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Cafe.Api.Tests.Support;

namespace Cafe.Api.Tests;

public sealed class DiagnosticsTests : IClassFixture<CafeFactory>
{
    private readonly HttpClient _client;

    public DiagnosticsTests(CafeFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Health_endpoint_reports_ok()
    {
        var response = await _client.GetAsync("/healthz");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("ok", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Version_endpoint_reports_the_build()
    {
        var version = await _client.GetFromJsonAsync<JsonElement>("/api/version");

        Assert.False(string.IsNullOrWhiteSpace(version.GetProperty("version").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(version.GetProperty("sha").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(version.GetProperty("shortSha").GetString()));
    }

    [Fact]
    public async Task Home_page_is_served()
    {
        var response = await _client.GetAsync("/");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("Self Healing Beans", await response.Content.ReadAsStringAsync());
    }
}
