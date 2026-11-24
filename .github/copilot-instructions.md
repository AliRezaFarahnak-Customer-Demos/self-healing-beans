# Copilot instructions for Self Healing Beans

A small coffee ordering app: a .NET 10 minimal API with a static frontend, one deployable, running on Azure App Service.

## Build and test

Run everything from the repository root.

```powershell
dotnet restore
dotnet build
dotnet test
```

- Run a single test: `dotnet test --filter "FullyQualifiedName~OrderTests"`
- Run the app: `dotnet run --project src/Cafe.Api --urls http://localhost:5211`
- The solution is `SelfHealingBeans.slnx`. Nullable reference types are on and warnings should stay at zero.

## Layout

- `src/Cafe.Api` holds the API. Features live in folders: `Menu`, `Campaigns`, `Orders`, `Pricing`, `Diagnostics`.
- `src/Cafe.Api/wwwroot` holds the vanilla HTML, CSS and ES-module frontend. There is no build step and no framework.
- `tests/Cafe.Api.Tests` holds xUnit tests that use `WebApplicationFactory<Program>`. `Support/CafeFactory.cs` swaps in a manual clock.
- `infra/`, `ops/`, `scripts/` and `.github/` hold Azure setup, agent configuration, demo tooling and workflows.

## Conventions

- Use minimal APIs and `record` types. Keep one feature per folder, with its endpoints, models and service together.
- Prices are whole DKK amounts. The menu catalog in `Menu/MenuCatalog.cs` is the single source of truth for items.
- Log errors with `ILogger` and structured properties, never string concatenation. The global exception handler in `Diagnostics` turns unhandled exceptions into a ProblemDetails 500 with a `traceId`.
- Telemetry is optional: it only turns on when `APPLICATIONINSIGHTS_CONNECTION_STRING` is set, so local runs and tests need nothing.
- Frontend code stays dependency free and respects `prefers-reduced-motion`.
- Use conventional commit messages such as `fix: ...`, `feat: ...`, `test: ...`.

## Working on bugs

- Every bug fix starts with a failing regression test. Write the test, watch it fail with the reported exception, then fix the code.
- Fix the root cause. Never swallow, catch-and-ignore or silence an exception to make a symptom disappear.
- Do not remove or hide menu items to avoid a problem.
- Keep pull requests small and focused on one fix.
- Do not touch `infra/`, `ops/` or `.github/` in bug fixes.
- Run `dotnet build` and `dotnet test` until both pass before opening a pull request.

## Pull requests

Title the pull request `fix: <what was fixed>`, with these sections: Root cause, Fix, Regression test, How verified. Link the issue with `Fixes #<number>`.
