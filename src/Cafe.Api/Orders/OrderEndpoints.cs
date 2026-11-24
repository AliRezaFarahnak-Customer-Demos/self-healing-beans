using Cafe.Api.Campaigns;
using Cafe.Api.Diagnostics;
using Cafe.Api.Menu;

namespace Cafe.Api.Orders;

public static class OrderEndpoints
{
    private const int MaxLines = 10;
    private const int MaxQuantity = 10;

    public static IEndpointRouteBuilder MapOrderEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/orders");

        group.MapPost("/", (CreateOrderRequest request, HttpContext http, OrderService orders, MenuCatalog catalog, CampaignState campaign) =>
        {
            var errors = Validate(request, catalog, campaign);
            if (errors.Count > 0)
            {
                return Results.ValidationProblem(errors);
            }

            http.Items[RequestContextKeys.Sku] = string.Join(',', request.Lines!.Select(l => l.Sku));

            var order = orders.Place(request);
            return Results.Created($"/api/orders/{order.Id}", OrderResponse.From(order, orders.Now));
        });

        group.MapGet("/{id}", (string id, OrderService orders) =>
            orders.Find(id) is { } order
                ? Results.Ok(OrderResponse.From(order, orders.Now))
                : Results.Problem(title: "Order not found", statusCode: StatusCodes.Status404NotFound));

        return app;
    }

    private static Dictionary<string, string[]> Validate(CreateOrderRequest? request, MenuCatalog catalog, CampaignState campaign)
    {
        var errors = new Dictionary<string, string[]>();
        var lines = request?.Lines;

        if (lines is null || lines.Count == 0)
        {
            errors["lines"] = ["Add at least one item to the order."];
            return errors;
        }

        if (lines.Count > MaxLines)
        {
            errors["lines"] = [$"An order can have at most {MaxLines} lines."];
            return errors;
        }

        for (var i = 0; i < lines.Count; i++)
        {
            var line = lines[i];
            var item = catalog.Find(line.Sku);

            if (item is null)
            {
                errors[$"lines[{i}].sku"] = [$"Unknown item '{line.Sku}'."];
                continue;
            }

            if (item.Seasonal && !campaign.WinterActive)
            {
                errors[$"lines[{i}].sku"] = [$"{item.Name} is not on the menu right now."];
            }

            if (line.Quantity is < 1 or > MaxQuantity)
            {
                errors[$"lines[{i}].quantity"] = [$"Quantity must be between 1 and {MaxQuantity}."];
            }

            if (line.Milk is not null &&
                !string.Equals(line.Milk, "regular", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(line.Milk, "oat", StringComparison.OrdinalIgnoreCase))
            {
                errors[$"lines[{i}].milk"] = ["Milk must be 'regular' or 'oat'."];
            }
        }

        return errors;
    }
}
