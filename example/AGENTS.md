# Kestrel API

Agent instructions for working on Kestrel API (`kestrel.example`).

## Commands

- Run tests: `npm test`
- Run linter: `npm run lint`

## Architecture

- `src/http/` handles request validation and response serialization for `kestrel.example`.
- `src/jobs/` runs background invoice reconciliation workers triggered by `kestrel-cli`.
- `src/db/` owns migrations and SQL queries; never bypass it with ad-hoc connections.

<a id="security"></a>
## Security

- Never commit credentials or secret values. Reference only environment variable names (`DATABASE_URL, KESTREL_SIGNING_KEY`).
- Report suspected security issues to security@kestrel.example instead of opening a public issue.
