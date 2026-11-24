namespace Cafe.Api.Menu;

public enum ItemKind
{
    Drink,
    Food
}

public sealed record MenuItem(
    string Sku,
    string Name,
    string Description,
    decimal PriceDkk,
    ItemKind Kind,
    bool Seasonal = false,
    bool MilkChoice = false,
    bool ExtraShot = false);

public sealed class MenuCatalog
{
    public IReadOnlyList<MenuItem> Core { get; } =
    [
        new("espresso", "Espresso", "Double ristretto, syrupy and sweet, with a hazelnut finish.", 28m, ItemKind.Drink, ExtraShot: true),
        new("flat-white", "Flat White", "Velvety microfoam over two shots of our house blend.", 42m, ItemKind.Drink, MilkChoice: true, ExtraShot: true),
        new("cappuccino", "Cappuccino", "Equal parts espresso, steamed milk and a thick dome of foam.", 40m, ItemKind.Drink, MilkChoice: true, ExtraShot: true),
        new("oat-latte", "Oat Latte", "Barista oat milk, toasted notes and a naturally sweet finish.", 48m, ItemKind.Drink, ExtraShot: true),
        new("cold-brew", "Cold Brew", "Steeped for 18 hours, served long over ice. Smooth and low acid.", 45m, ItemKind.Drink, ExtraShot: true),
        new("matcha-latte", "Matcha Latte", "Ceremonial grade matcha whisked into silky milk.", 52m, ItemKind.Drink, MilkChoice: true),
        new("cinnamon-bun", "Cinnamon Bun", "Baked every morning with cardamom, butter and pearl sugar.", 36m, ItemKind.Food)
    ];

    public IReadOnlyList<MenuItem> Seasonal { get; } =
    [
        new("gingerbread-latte", "Gingerbread Latte", "Espresso, steamed milk, molasses and warm gingerbread spice.", 58m, ItemKind.Drink, Seasonal: true, MilkChoice: true, ExtraShot: true),
        new("spiced-orange-mocha", "Spiced Orange Mocha", "Dark chocolate, orange zest and a pinch of clove and cinnamon.", 62m, ItemKind.Drink, Seasonal: true, MilkChoice: true, ExtraShot: true)
    ];

    public IEnumerable<MenuItem> All => Core.Concat(Seasonal);

    public MenuItem? Find(string? sku) =>
        All.FirstOrDefault(i => string.Equals(i.Sku, sku, StringComparison.OrdinalIgnoreCase));

    public IReadOnlyList<MenuItem> For(bool winterActive) =>
        winterActive ? [.. Core, .. Seasonal] : Core;
}
