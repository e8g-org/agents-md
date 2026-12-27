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
  <img src="docs/banner.svg" alt="Agent instructions that never drift: agents.toml and generic templates generate AGENTS.md and a review skill; the check reports 2/2 in sync." width="880">
</p>

Agent instruction files (`AGENTS.md`, skills) drift when edited by hand across repositories, and reusable templates quietly pick up site-specific names. `agents-md` renders those files from generic templates plus one TOML file of site values, and fails CI when any generated file falls out of sync.

A value changes, `check` catches the stale files, `regen` rewrites them:

<p align="center">
  <img src="docs/demo.svg" alt="Demo: after changing the test command in agents.toml, check reports AGENTS.md and the review skill as stale, regen rewrites both, and check reports them in sync." width="960">
</p>

## What it gives you

- **Template rendering and drift checks**: `regen` writes each target from generic templates, inline `[values]`, and Markdown `[fragments]`; `check` exits `1` when any generated file differs.
- **Template leak guards**: `site_terms` (case-insensitive whole-word checks, with per-target `allow` exceptions) and `site_patterns` (regular expressions) reject site-specific words or IDs inside templates.
- **Non-blankable safety sections**: `guarded_sections` (from `<a id="..."></a>` to the next anchor) and `strict = true` targets accept required `{{key}}` placeholders only, so site configuration cannot blank a rule with `{{?key}}`.

## Use it

Node.js 22 or later, one runtime dependency (`smol-toml`; Deno is
supported via JSR):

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
guarded_sections = ["security"]
site_terms = ["Kestrel", "kestrel.example"]
site_patterns = ['KES-[0-9]+']

[[target]]
template = "templates/AGENTS.md.tmpl"
output = "AGENTS.md"

[values]
project_name = "Kestrel API"
test_cmd = "npm test"
extra_notes = ""

[fragments]
architecture = "fragments/architecture.md"
```

```console
$ agents-md regen
generated: AGENTS.md
$ agents-md check
instruction files are in sync
```

See [example/](example/) for a complete working site with `AGENTS.md`, a skill template, and a fragment.

## Commands

| Command | Effect |
| --- | --- |
| `regen` | Render every target from templates and config values and write the output files (output parent directories must already exist). |
| `check` | Verify every target matches its rendered output; exit `1` when one is stale or invalid. |
| `--help`, `-h` | Print CLI usage to stdout and exit `0`. |

Shared flags:

- `--config <file>`: TOML configuration path relative to `--root` (default: `agents.toml`).
- `--root <repository>`: Repository root directory (default: current working directory).

Exit codes: `0` ok / in sync, `1` stale target or config/template/IO error, `2` invalid CLI usage.
See [llms.txt](llms.txt) for the full configuration schema and [docs/ci.md](docs/ci.md) for CI integration.

## Programmatic API

```ts
import { generate, lintTemplate, parseConfig, render } from "@e8g/agents-md";

const files = generate(".", "agents.toml");
for (const { path, content } of files) {
  console.log(path, content.length);
}
```

Also exported: `AgentsMdError`, `placeholders`, `section`, and types `SiteConfig` and `Target`.

## Limits

Templates have no conditionals or loops by design — only required (`{{key}}`) and optional (`{{?key}}`) placeholders. `agents-md` checks form, not meaning: it verifies placeholder declarations, banned terms or patterns, and file sync, not whether your instructions are accurate or safe. The content of every value and fragment is the user's responsibility.

## Develop

```sh
pnpm install && pnpm test && pnpm run typecheck && pnpm run lint
```

Install: [docs/install.md](docs/install.md) · CI: [docs/ci.md](docs/ci.md) ·
LLM setup: [llms.txt](llms.txt) · Releases: [changelog](docs/changelog.md) ·
MIT license.
