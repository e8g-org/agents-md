# Install

Every channel ships the same CLI (Node 22+; Deno and Bun work too). The npm/JSR
package has one runtime dependency (`smol-toml`), inlined in the single-file
bundle.

## Try it now, nothing installed

```sh
npx @e8g/agents-md check
```

`pnpm dlx @e8g/agents-md check` and `bunx @e8g/agents-md check` work too.

## In a project

Pinned, so CI and teammates run the same version:

```sh
pnpm add -D --save-exact @e8g/agents-md   # or npm install -D / bun add -d
pnpm exec agents-md check
```

## On your machine

A global `agents-md` command (one self-contained file, checksum-verified,
installed to `~/.local/bin`):

```sh
curl -fsSL https://raw.githubusercontent.com/e8g-org/agents-md/main/install.sh | sh
```

- `AGENTS_MD_INSTALL_DIR` changes the destination.
- `AGENTS_MD_VERSION=<tag>` pins a [release](https://github.com/e8g-org/agents-md/releases).
- The script refuses a file that does not match the release `SHA256SUMS`.

## Manual download

Take `agents-md.mjs` from a [release](https://github.com/e8g-org/agents-md/releases)
and run `node agents-md.mjs check`. To verify it was built by this repository's
`Release` workflow:

```sh
gh attestation verify agents-md.mjs --repo e8g-org/agents-md
```

## Deno, from JSR

```sh
deno run --allow-read --allow-write jsr:@e8g/agents-md check
```

JSR from Node: `pnpm add -D jsr:@e8g/agents-md` (pnpm 10.9+) gives the
TypeScript API; the npm package is the one that provides the `agents-md`
command. Deno skips versions published less than 24 hours ago by default
(`minimumDependencyAge`).

## Provenance

Every release is published to npm, JSR and GitHub releases by this repository's
`Release` workflow, without any stored token (OIDC trusted publishing), with a
provenance attestation: `npm audit signatures` checks the npm one; JSR shows it
on the package page.

## Without a registry

Vendor the `src/` directory into your repository, or clone this repository and
call `node /path/to/agents-md/src/agents-md.ts` (Node 23.6+ runs the TypeScript
as is; Node 22 needs `NODE_OPTIONS=--experimental-strip-types`). Node does not
strip types under `node_modules`, which is why the npm package ships compiled
JavaScript. Vendoring `src/` or cloning needs `smol-toml` 1.9.1 in the host
project (run `pnpm install` in the clone).
