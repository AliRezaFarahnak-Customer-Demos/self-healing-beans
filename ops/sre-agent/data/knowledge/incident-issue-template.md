# Incident issue template

Use this template for every GitHub issue you open for a brewtime-error alert. Fill in every section with real values from the telemetry and the source code. Do not leave a section empty.

Title: `[sre-incident] <ExceptionType> in <Method>`
Label: `sre-incident`

## Summary

One or two sentences: what failed, on which endpoint, since when, and how often.

## Customer impact

Who is affected and how. State the failing endpoint, the HTTP status customers see, the number of failed requests in the window, and what still works.

## Evidence

- **KQL used:** the exact query you ran, in a fenced `kusto` block.
- **Operation id:** one operation id of a failing request.
- **Message:** the exception message.
- **Exception type and method:** the fully qualified type and the method that threw.
- **Count, first seen, last seen:** from the query.
- **Properties:** the `sku` and `campaign` values from the custom dimensions.
- **Top 5 stack frames:** a fenced block with the first five frames of the stack trace.

## Suspected root cause

`path/to/File.cs:line`

Quote the relevant lines of code from the main branch in a fenced `csharp` block and explain in two or three sentences why they throw for the observed input.

## Repro steps

Numbered steps that reproduce the failure against the running API, including the HTTP method, path, request body and expected versus actual response.

## Suggested fix and regression test

- **Fix:** the smallest change that fixes the root cause. Do not suggest catching and ignoring the exception.
- **Regression test:** the xUnit test that should fail before the fix and pass after it. Name the test project and describe the arrange, act and assert steps.

## Links

- Application Insights resource and the failing operation
- The Azure Monitor alert
- The source file on the main branch at the suspected line
