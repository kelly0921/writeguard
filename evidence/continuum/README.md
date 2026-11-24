# Continuum runtime evidence

`runtime/` is generated and ignored. `pnpm continuum:demo` writes:

- `state.json`: reloadable local development state.
- `<campaign>/<run>/receipt.json`: redacted vertical-slice receipt.
- `<campaign>/<run>/pr-preview.md`: local preview; no GitHub mutation.
- `<campaign>/<run>/patch.diff`: bounded patch preview.

When `DATABASE_URL` is configured, equivalent artifacts are written beneath
`runtime/cockroachdb/<campaign>/<run>/`, and their receipt identifies
`cockroachdb` as the persistence adapter.

The local JSON artifacts are not proof of a database integration. CockroachDB
claims require the live database tests and the `cockroachdb` receipt. Neither
artifact type is proof of Bedrock, GitHub, Managed MCP, or AWS execution.
