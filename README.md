# Self Healing Beans

A coffee shop demo that shows an incident handled end to end by software: an alert fires, an Azure SRE Agent investigates and opens a GitHub issue, a GitHub Copilot automation prepares the fix as a pull request, and a human reviews and merges it. Then GitHub Actions deploys.

It is a single .NET 10 minimal API that also serves a static, framework-free storefront.

## The loop

```mermaid
flowchart LR
    subgraph Customer
        U[Customer browser]
    end

    subgraph Azure["Azure (swedencentral)"]
        APP["App Service<br/>.NET 10 API and storefront"]
        AI[("Application Insights<br/>and Log Analytics")]
        AL{{"Azure Monitor alert<br/>brewtime-error"}}
        SRE["Azure SRE Agent<br/>roast-cause-analyst"]
    end

    subgraph GitHub
        ISS["Issue<br/>label sre-incident"]
        AUTO["Copilot automation<br/>hotfix-barista"]
        PR["Pull request<br/>with regression test"]
        GHA["GitHub Actions<br/>build, test, deploy"]
    end

    H(["Engineer reviews and merges"])

    U -->|orders| APP
    APP -->|traces, exceptions| AI
    AI -->|log search rule| AL
    AL -->|incident| SRE
    SRE -->|queries telemetry, reads code| AI
    SRE -->|opens| ISS
    ISS -->|issue labeled| AUTO
    AUTO -->|opens| PR
    PR --> H
    H -->|merge to main| GHA
    GHA -->|OIDC deploy| APP
    APP -.->|new version badge| U
```

## Run it locally

Requirements: .NET 10 SDK.

```powershell
dotnet restore
dotnet build
dotnet test
dotnet run --project src/Cafe.Api --urls http://localhost:5211
```

Open http://localhost:5211. Local runs and tests need no Azure resources: telemetry only turns on when `APPLICATIONINSIGHTS_CONNECTION_STRING` is set.

You can also ask Copilot in this repository to **start the app locally**. The `start-local` skill builds the API, starts it in the background, waits for `/healthz` and opens the storefront.

If your network blocks public package registries, restore through your user-level NuGet configuration. This repository never contains a `nuget.config`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/menu` | Menu with prices in DKK |
| GET, PUT | `/api/campaigns/winter` | Read or set the winter campaign, body `{"active": true}` |
| POST | `/api/orders` | Place an order, returns 201 with `id`, `total`, `status` |
| GET | `/api/orders/{id}` | Order status: received, grinding, brewing, pouring, ready |
| GET | `/healthz` | Health check |
| GET | `/api/version` | Deployed commit sha, GitHub Actions run number and the latest commits |

The "Barista console" switch in the header calls the campaign endpoint. The footer badge shows the GitHub Actions run number and the deployed sha, and announces a new version when it changes. Hover, focus or tap it for release notes of the latest commits; the `deploy` workflow writes them to `build-info.json` next to the app, so local runs show only the sha. After a deploy, an open tab reloads itself into the new storefront when its cart is empty and no dialog is open; otherwise it keeps the storefront it loaded until you refresh.

## Repository layout

| Path | Contents |
| --- | --- |
| `src/Cafe.Api` | API and static frontend in `wwwroot` |
| `tests/Cafe.Api.Tests` | xUnit tests with `WebApplicationFactory` |
| `infra` | Azure setup and teardown scripts (az CLI) |
| `ops/sre-agent` | Azure SRE Agent configuration as code |
| `ops/copilot` | Copilot automation prompt |
| `scripts` | Warmup and reset scripts for the demo |
| `.github` | Workflows and Copilot instructions |
| `DEMO.md` | The run sheet for the live demo |

## Setting it up

1. `pwsh infra/setup.ps1` creates the Azure resources, the alert rule, the deploy identity and the repository variables.
2. Deploy by pushing to `main`. The `deploy` workflow builds, tests, publishes, deploys with OIDC, smoke tests `/healthz` and waits until `/api/version` returns the new commit.
3. Configure the SRE Agent from `ops/sre-agent` and the Copilot automation from `ops/copilot`.
4. Before a demo run `pwsh scripts/warmup.ps1`. For another run, ask Copilot **"Reset the demo to its original state and code"** or follow the [preview and reset commands](DEMO.md#reset). To remove the Azure resources instead, run `pwsh infra/teardown.ps1`.
