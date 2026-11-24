using System.Diagnostics;

namespace Cafe.Api.Diagnostics;

public static class Telemetry
{
    public const string OrdersSourceName = "Cafe.Orders";

    public static readonly ActivitySource Orders = new(OrdersSourceName);
}

public static class RequestContextKeys
{
    public const string Sku = "cafe.sku";
}
