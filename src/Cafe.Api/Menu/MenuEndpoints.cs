using Cafe.Api.Campaigns;
using Cafe.Api.Pricing;

namespace Cafe.Api.Menu;

public sealed record MenuResponse(string Currency, bool WinterActive, Surcharges Surcharges, IReadOnlyList<MenuItem> Items);

public sealed record Surcharges(decimal OatMilkDkk, decimal ExtraShotDkk);

public static class MenuEndpoints
{
    public static IEndpointRouteBuilder MapMenuEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/menu", (MenuCatalog catalog, CampaignState campaign) =>
            new MenuResponse(
                "DKK",
                campaign.WinterActive,
                new Surcharges(PricingService.OatMilkSurchargeDkk, PricingService.ExtraShotSurchargeDkk),
                catalog.For(campaign.WinterActive)));

        return app;
    }
}
