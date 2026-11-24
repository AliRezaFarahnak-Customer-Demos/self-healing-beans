using System.Collections.Concurrent;
using System.Security.Cryptography;
using Cafe.Api.Campaigns;
using Cafe.Api.Diagnostics;
using Cafe.Api.Menu;
using Cafe.Api.Pricing;

namespace Cafe.Api.Orders;

public sealed class OrderService
{
    private const int MaxStoredOrders = 2000;

    private readonly MenuCatalog _catalog;
    private readonly PricingService _pricing;
    private readonly CampaignState _campaign;
    private readonly TimeProvider _time;
    private readonly ConcurrentDictionary<string, Order> _orders = new(StringComparer.OrdinalIgnoreCase);

    public OrderService(MenuCatalog catalog, PricingService pricing, CampaignState campaign, TimeProvider time)
    {
        _catalog = catalog;
        _pricing = pricing;
        _campaign = campaign;
        _time = time;
    }

    public DateTimeOffset Now => _time.GetUtcNow();

    public Order Place(CreateOrderRequest request)
    {
        var lines = request.Lines ?? [];

        using var activity = Telemetry.Orders.StartActivity("PlaceOrder");
        activity?.SetTag("sku", string.Join(',', lines.Select(l => l.Sku)));
        activity?.SetTag("campaign", _campaign.Label);

        var priced = new List<PricedLine>(lines.Count);
        foreach (var line in lines)
        {
            var item = _catalog.Find(line.Sku)!;
            var milk = item.MilkChoice ? NormalizeMilk(line.Milk) : null;
            priced.Add(_pricing.Quote(item.Sku, line.Quantity, milk, item.ExtraShot && line.ExtraShot));
        }

        var order = new Order(NewId(), priced, priced.Sum(l => l.LineTotalDkk), _time.GetUtcNow());
        Store(order);
        return order;
    }

    public Order? Find(string id) => _orders.TryGetValue(id, out var order) ? order : null;

    private static string? NormalizeMilk(string? milk) =>
        string.Equals(milk, "oat", StringComparison.OrdinalIgnoreCase) ? "oat" : "regular";

    private static string NewId() => Convert.ToHexString(RandomNumberGenerator.GetBytes(3));

    private void Store(Order order)
    {
        _orders[order.Id] = order;
        if (_orders.Count <= MaxStoredOrders)
        {
            return;
        }

        foreach (var stale in _orders.Values.OrderBy(o => o.CreatedAt).Take(_orders.Count - MaxStoredOrders))
        {
            _orders.TryRemove(stale.Id, out _);
        }
    }
}
