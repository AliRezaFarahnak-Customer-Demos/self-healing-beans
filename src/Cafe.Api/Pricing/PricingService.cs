using Cafe.Api.Campaigns;
using Cafe.Api.Diagnostics;
using Cafe.Api.Menu;

namespace Cafe.Api.Pricing;

public sealed record PricedLine(
    string Sku,
    string Name,
    int Quantity,
    string? Milk,
    bool ExtraShot,
    decimal UnitPriceDkk,
    decimal LineTotalDkk);

public sealed class PricingService
{
    public const decimal OatMilkSurchargeDkk = 6m;
    public const decimal ExtraShotSurchargeDkk = 8m;

    private readonly IReadOnlyDictionary<string, decimal> _unitPrices;
    private readonly IReadOnlyDictionary<string, string> _names;
    private readonly CampaignState _campaign;

    public PricingService(MenuCatalog catalog, CampaignState campaign)
    {
        _campaign = campaign;
        _unitPrices = catalog.Core.ToDictionary(i => i.Sku, i => i.PriceDkk, StringComparer.OrdinalIgnoreCase);
        _names = catalog.All.ToDictionary(i => i.Sku, i => i.Name, StringComparer.OrdinalIgnoreCase);
    }

    public PricedLine Quote(string sku, int quantity, string? milk, bool extraShot)
    {
        using var activity = Telemetry.Orders.StartActivity("QuotePrice");
        activity?.SetTag("sku", sku);
        activity?.SetTag("campaign", _campaign.Label);

        var unitPrice = _unitPrices[sku];
        if (string.Equals(milk, "oat", StringComparison.OrdinalIgnoreCase))
        {
            unitPrice += OatMilkSurchargeDkk;
        }

        if (extraShot)
        {
            unitPrice += ExtraShotSurchargeDkk;
        }

        return new PricedLine(sku, _names[sku], quantity, milk, extraShot, unitPrice, unitPrice * quantity);
    }
}
