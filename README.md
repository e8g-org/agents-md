# agents-md

**Generate AGENTS.md and agent skills from generic templates and your own values, and catch drift.**

<p align="center">
  <a href="https://www.npmjs.com/package/@e8g/agents-md"><img src="https://img.shields.io/npm/v/@e8g/agents-md?logo=npm&label=npm" alt="npm version"></a>
  <a href="https://jsr.io/@e8g/agents-md"><img src="https://jsr.io/badges/@e8g/agents-md" alt="JSR version"></a>
  <a href="https://jsr.io/@e8g/agents-md/score"><img src="https://jsr.io/badges/@e8g/agents-md/score" alt="JSR score"></a>
  <a href="https://github.com/e8g-org/agents-md/releases/latest"><img src="https://img.shields.io/github/v/release/e8g-org/agents-md?logo=github&label=release" alt="GitHub release"></a>
  <a href="https://github.com/e8g-org/agents-md/actions/workflows/ci.yml"><img src="https://github.com/e8g-org/agents-md/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <img src="https://img.shields.io/node/v/@e8g/agents-md?logo=nodedotjs" alt="Node version">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/e8g-org/agents-md" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/banner.svg" alt="TODO: describe the banner diagram." width="880">
</p>

TODO: short problem statement (2–3 sentences explaining what drifts and what agents-md keeps in sync).

<p align="center">
  <img src="docs/demo.svg" alt="TODO: describe the demo walkthrough." width="960">
</p>

## What it gives you

- **TODO: core capability 1**: short explanation.
- **TODO: core capability 2**: short explanation.
- **TODO: core guarantee 3**: short explanation.

## Use it

Node.js 22 or later, zero dependencies (Deno and Bun work too):

```sh
npx @e8g/agents-md check     # try it now, nothing installed
pnpm add -D --save-exact @e8g/agents-md && pnpm exec agents-md check
```

Other channels (`install.sh`, JSR, manual download, vendoring, provenance):
[docs/install.md](docs/install.md).

## Set up with an LLM

Give [`llms.txt`](llms.txt) to your coding agent (Claude Code, Codex CLI,
Mistral Vibe, opencode, Cursor…) so it can inspect your repository, write the
configuration, regenerate targets and wire CI:

```text
Read https://raw.githubusercontent.com/e8g-org/agents-md/main/llms.txt and set up @e8g/agents-md in this repository.
```

`llms.txt` is also bundled in the npm package at
`node_modules/@e8g/agents-md/llms.txt` for offline agents.

## The canonical file

```toml
# TODO: minimal 10–15 line configuration example.
```

```console
$ agents-md regen
# TODO: expected regen output
$ agents-md check
# TODO: expected check output
```

## Commands

| Command | Effect |
| --- | --- |
| `regen` | Rewrite generated targets from the canonical file. |
| `check` | Verify every target matches; exit `1` when one is stale. |

TODO: list shared flags (`--config`, `--root`, etc.) and link to detailed reference docs

## Programmatic API

```ts
import { /* TODO */ } from "@e8g/agents-md";

// TODO: minimal TypeScript usage example.
```

## Limits

TODO: 2–3 sentences stating what agents-md deliberately does not do

## Develop

```sh
pnpm install && pnpm test && pnpm run typecheck && pnpm run lint
```

Install: [docs/install.md](docs/install.md) · CI: [docs/ci.md](docs/ci.md) ·
LLM setup: [llms.txt](llms.txt) · Releases: [changelog](docs/changelog.md) ·
MIT license.
