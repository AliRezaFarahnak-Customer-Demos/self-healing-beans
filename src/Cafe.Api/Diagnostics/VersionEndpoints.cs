using System.Reflection;

namespace Cafe.Api.Diagnostics;

public sealed record VersionResponse(string Version, string Sha, string ShortSha);

public static class VersionEndpoints
{
    public static VersionResponse Current { get; } = Read();

    public static IEndpointRouteBuilder MapVersionEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/version", () => Current);
        app.MapGet("/healthz", () => Results.Text("ok"));
        return app;
    }

    private static VersionResponse Read()
    {
        var informational = typeof(VersionEndpoints).Assembly
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "0.0.0";

        var plus = informational.IndexOf('+');
        var version = plus >= 0 ? informational[..plus] : informational;
        var sha = plus >= 0 ? informational[(plus + 1)..] : "local";
        var shortSha = sha.Length > 7 ? sha[..7] : sha;

        return new VersionResponse(version, sha, shortSha);
    }
}
