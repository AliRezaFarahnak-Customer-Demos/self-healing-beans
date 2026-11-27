---
name: start-local
description: Start the Self Healing Beans coffee app on this machine at http://localhost:5211 and open the storefront. Use for "start local", "run the app locally", "start the coffee shop on localhost", "restart the local app" or "is the local app running". Not for deploying to Azure, warming up the live demo, resetting the demo, or running tests.
---

# Start Self Healing Beans locally

Run the API and storefront from the working tree at http://localhost:5211, using PowerShell at the repository root. A local run needs only the .NET 10 SDK: no Azure resources, sign-in or secrets. Orders and the winter switch live in memory, so a restart clears them. Restart after C# changes; a browser refresh picks up `wwwroot` edits.

1. **Reuse a running copy.** Check what owns port 5211:

   ```powershell
   $owner = Get-NetTCPConnection -LocalPort 5211 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess
   if ($owner) { Get-Process -Id $owner | Select-Object Id, ProcessName, StartTime; Invoke-RestMethod http://localhost:5211/healthz -TimeoutSec 5 } else { 'Port 5211 is free.' }
   ```

   If `/healthz` answers `ok` and the user didn't ask for a restart, go to step 5. To restart, or when another program holds the port, stop the process with `Stop-Process -Id <PID>` only if you started it in this session; otherwise ask the user first. Never stop processes by name.

2. **Build in the foreground.** Run `dotnet build src/Cafe.Api` and report any build error as it is; don't edit code to get past it. If restore fails with NU1301 or a TLS error, check `dotnet nuget list source` and restore through the user-level NuGet configuration. Never add a `nuget.config` to the repository.

3. **Start it in the background.** Run both lines as one long-lived background command that keeps running after your turn, for example a detached async shell:

   ```powershell
   Remove-Item Env:APPLICATIONINSIGHTS_CONNECTION_STRING -ErrorAction SilentlyContinue
   dotnet run --no-build --project src/Cafe.Api --urls http://localhost:5211
   ```

   Clearing the variable keeps local telemetry out of the live Application Insights, so a local winter-menu failure can't fire the `brewtime-error` alert or start an SRE Agent investigation.

4. **Wait until it's healthy.** Check with these requests only; don't place orders or switch the winter menu unless the user asks.

   ```powershell
   $health = $null
   foreach ($attempt in 1..30) {
       try { $health = Invoke-RestMethod http://localhost:5211/healthz -TimeoutSec 5 } catch { }
       if ($health -eq 'ok') { break }
       Start-Sleep -Seconds 2
   }
   if ($health -ne 'ok') { throw 'The app did not answer /healthz within a minute.' }
   Invoke-RestMethod http://localhost:5211/api/version
   ```

   If it times out, read the background command's output and report the actual error, such as the port already being in use.

5. **Open and report.** Open http://localhost:5211 for the user, in the VS Code integrated browser when it's available. Report the URL, the ID of the process listening on 5211, the version and short SHA from `/api/version`, and the stop command `Stop-Process -Id <PID>`.
