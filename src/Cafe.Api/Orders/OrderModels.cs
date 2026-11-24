using Cafe.Api.Pricing;

namespace Cafe.Api.Orders;

public sealed record OrderLineRequest(string? Sku, int Quantity = 1, string? Milk = null, bool ExtraShot = false);

public sealed record CreateOrderRequest(List<OrderLineRequest>? Lines);

public sealed record Order(string Id, IReadOnlyList<PricedLine> Lines, decimal Total, DateTimeOffset CreatedAt);

public sealed record OrderLineResponse(
    string Sku,
    string Name,
    int Quantity,
    string? Milk,
    bool ExtraShot,
    decimal LineTotal);

public sealed record OrderResponse(
    string Id,
    string Status,
    decimal Total,
    string Currency,
    double Progress,
    int ReadyInSeconds,
    IReadOnlyList<OrderLineResponse> Lines,
    DateTimeOffset CreatedAt)
{
    public static OrderResponse From(Order order, DateTimeOffset now)
    {
        var elapsed = now - order.CreatedAt;
        return new OrderResponse(
            order.Id,
            OrderProgress.StatusAt(elapsed),
            order.Total,
            "DKK",
            OrderProgress.FractionAt(elapsed),
            OrderProgress.SecondsLeft(elapsed),
            [.. order.Lines.Select(l => new OrderLineResponse(l.Sku, l.Name, l.Quantity, l.Milk, l.ExtraShot, l.LineTotalDkk))],
            order.CreatedAt);
    }
}

public static class OrderProgress
{
    public const int TotalSeconds = 12;

    public static string StatusAt(TimeSpan elapsed) => elapsed.TotalSeconds switch
    {
        < 2 => "received",
        < 5 => "grinding",
        < 8 => "brewing",
        < TotalSeconds => "pouring",
        _ => "ready"
    };

    public static double FractionAt(TimeSpan elapsed) =>
        Math.Clamp(elapsed.TotalSeconds / TotalSeconds, 0d, 1d);

    public static int SecondsLeft(TimeSpan elapsed) =>
        Math.Max(0, (int)Math.Ceiling(TotalSeconds - elapsed.TotalSeconds));
}
