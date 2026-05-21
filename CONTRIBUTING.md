# Contributing to ARCtestnetUI

Thanks for your interest in improving the Arc Testnet faucet utility.

## Prerequisites

- **Node.js ≥ 18** (Node 20 is used in CI).
- [Foundry](https://book.getfoundry.sh) — optional, recommended for generating a treasury wallet.

## Project layout

This is an npm-workspaces monorepo:

| Path | What it is |
|---|---|
| `packages/shared` | Shared request/response types for the faucet API. |
| `packages/wallet-core` | Framework-agnostic EIP-1193 / EIP-6963 wallet module + viem wallet generation. |
| `packages/widget` | The embeddable `<arc-faucet>` web component. |
| `packages/faucet-server` | Automated ethers v6 faucet API (Node + Express). |
| `apps/demo` | Vite + TypeScript demo that embeds the widget. |

The `npm run generate:wallet` script (viem) creates a fresh wallet for use as a treasury.

## Development workflow

```bash
npm install                 # install all workspaces

cp packages/faucet-server/.env.example packages/faucet-server/.env
# set TREASURY_PRIVATE_KEY (cast wallet new) and fund it at https://faucet.circle.com

npm run dev                  # run the faucet API + demo together
npm run typecheck            # strict type-check across all packages
npm run build                # build every package
```

Per-package scripts are also available, e.g. `npm run dev -w @arc-faucet/faucet-server`.

## Code style

- **TypeScript, strict mode.** The shared `tsconfig.base.json` enables `strict`,
  `noUncheckedIndexedAccess`, and `verbatimModuleSyntax` — use `import type` for type-only
  imports.
- Keep the wallet module **framework-agnostic**: `packages/wallet-core` must not depend on any UI
  framework and must work against a raw EIP-1193 provider.
- Match the surrounding code's naming, comment density, and structure.
- Never commit secrets. `.env` files are git-ignored — keep them that way.

## Submitting changes

1. Branch from `main` (e.g. `feat/...`, `fix/...`, `docs/...`).
2. Ensure `npm run typecheck` and `npm run build` pass.
3. Open a pull request using the provided template; describe the change and how you verified it.
4. CI (`.github/workflows/ci.yml`) runs typecheck + build on every push and PR.

Use clear, imperative commit messages (e.g. `fix: reject expired nonces`).

## Security

Do not report exploitable vulnerabilities in public issues — follow [SECURITY.md](./SECURITY.md).
