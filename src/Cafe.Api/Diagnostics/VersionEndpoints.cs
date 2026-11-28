using System.Reflection;
using System.Text.Json;

namespace Cafe.Api.Diagnostics;

public sealed record ReleaseNote(string Sha, string Subject, string Author, DateTimeOffset Date);

public sealed record BuildInfo(int? Build, string? RunUrl, DateTimeOffset? BuiltAt, IReadOnlyList<ReleaseNote> Notes)
{
    public const string FileName = "build-info.json";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static BuildInfo None { get; } = new(null, null, null, []);

    // The deploy workflow writes this file next to the app: the GitHub Actions run number and the latest commits.
    // Local runs and tests have no file, so they report no build number and no release notes.
    public static BuildInfo Load(string path, ILogger logger)
    {
        if (!File.Exists(path))
        {
            return None;
        }

        try
        {
            using var stream = File.OpenRead(path);
            var info = JsonSerializer.Deserialize<BuildInfo>(stream, Json) ?? None;
            return info with { Notes = info.Notes ?? [] };
        }
        catch (Exception ex) when (ex is JsonException or IOException)
        {
            logger.LogWarning(ex, "Could not read build info from {BuildInfoPath}", path);
            return None;
        }
    }
}

public sealed record VersionResponse(
    string Version,
    string Sha,
    string ShortSha,
    int? Build,
    string? RunUrl,
    DateTimeOffset? BuiltAt,
    IReadOnlyList<ReleaseNote> Notes);

public static class VersionEndpoints
{
    public static IEndpointRouteBuilder MapVersionEndpoints(this IEndpointRouteBuilder app)
    {
        var logger = app.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(VersionEndpoints));
        var build = BuildInfo.Load(Path.Combine(AppContext.BaseDirectory, BuildInfo.FileName), logger);
        var (version, sha) = ReadAssemblyVersion();
        var current = new VersionResponse(version, sha, sha.Length > 7 ? sha[..7] : sha, build.Build, build.RunUrl, build.BuiltAt, build.Notes);

        app.MapGet("/api/version", () => current);
        app.MapGet("/healthz", () => Results.Text("ok"));
        return app;
    }

    private static (string Version, string Sha) ReadAssemblyVersion()
    {
        var informational = typeof(VersionEndpoints).Assembly
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "0.0.0";

        var plus = informational.IndexOf('+');
        var version = plus >= 0 ? informational[..plus] : informational;
        var sha = plus >= 0 ? informational[(plus + 1)..] : "local";
        return (version, sha);
    }
}
