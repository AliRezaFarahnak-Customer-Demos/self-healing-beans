using System.Text.Json;
using System.Text.Json.Serialization;
using Cafe.Api.Campaigns;
using Cafe.Api.Diagnostics;
using Cafe.Api.Menu;
using Cafe.Api.Orders;
using Cafe.Api.Pricing;

var builder = WebApplication.CreateBuilder(args);

builder.AddCafeTelemetry();

builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<MenuCatalog>();
builder.Services.AddSingleton<CampaignState>();
builder.Services.AddSingleton<PricingService>();
builder.Services.AddSingleton<OrderService>();

var app = builder.Build();

app.UseExceptionHandler();

app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/api"))
    {
        context.Response.Headers.CacheControl = "no-store";
    }

    await next();
});

app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = context => context.Context.Response.Headers.CacheControl = "no-cache"
});

app.MapVersionEndpoints();
app.MapMenuEndpoints();
app.MapCampaignEndpoints();
app.MapOrderEndpoints();

app.Run();

public partial class Program;
