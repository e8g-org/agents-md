# CI

Run the sync check on every push and pull request — a stale generated target
then fails the build instead of drifting silently:

```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 24
      # With @e8g/agents-md in devDependencies (vendored copy: add smol-toml
      # 1.9.1, then node src/agents-md.ts check).
      - run: corepack enable && pnpm install --frozen-lockfile
      - run: pnpm exec agents-md check
```
