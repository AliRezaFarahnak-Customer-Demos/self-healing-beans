Azure SRE Agent opened this issue from a production alert. Fix the root cause.
1) Read the issue: exception, stack trace, file and line, repro steps.
2) Reproduce first: add a focused xUnit regression test that fails with the same exception.
3) Make the smallest safe change that fixes the root cause. Do not catch and ignore the exception, do not remove menu items, do not touch infra/, ops/ or .github/.
4) Run dotnet build and dotnet test until everything passes.
5) Open a pull request titled 'fix: <what was fixed>' with sections Root cause, Fix, Regression test, How verified, and 'Fixes #<issue number>'.
6) Comment on the issue with a two-line summary and the PR link.
