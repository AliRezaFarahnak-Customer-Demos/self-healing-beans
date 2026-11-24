using Azure.Identity;
using Azure.Monitor.OpenTelemetry.AspNetCore;
using OpenTelemetry.Trace;

namespace Cafe.Api.Diagnostics;

public static class TelemetryExtensions
{
    public static WebApplicationBuilder AddCafeTelemetry(this WebApplicationBuilder builder)
    {
        var connectionString = builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"];
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return builder;
        }

        builder.Services
            .AddOpenTelemetry()
            .UseAzureMonitor(options =>
            {
                options.ConnectionString = connectionString;
                options.Credential = new ManagedIdentityCredential(ManagedIdentityId.SystemAssigned);
                options.SamplingRatio = 1.0f;
                options.TracesPerSecond = null;
            })
            .WithTracing(tracing => tracing.AddSource(Telemetry.OrdersSourceName));

        return builder;
    }
}
