using System.Diagnostics;
using Cafe.Api.Campaigns;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Cafe.Api.Diagnostics;

public sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;
    private readonly CampaignState _campaign;

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger, CampaignState campaign)
    {
        _logger = logger;
        _campaign = campaign;
    }

    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var sku = httpContext.Items[RequestContextKeys.Sku] as string ?? "n/a";
        var campaign = _campaign.Label;
        var traceId = Activity.Current?.TraceId.ToString() ?? httpContext.TraceIdentifier;

        _logger.LogError(
            exception,
            "Unhandled exception on {method} {path} (sku={sku}, campaign={campaign}, traceId={traceId})",
            httpContext.Request.Method,
            httpContext.Request.Path.Value,
            sku,
            campaign,
            traceId);

        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status500InternalServerError,
            Title = "We spilled your order",
            Detail = "Something went wrong while preparing your order.",
            Type = "https://tools.ietf.org/html/rfc9110#section-15.6.1",
            Instance = httpContext.Request.Path.Value
        };
        problem.Extensions["traceId"] = traceId;

        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(problem, options: null, contentType: "application/problem+json", cancellationToken);
        return true;
    }
}
