# Security Policy

## Scope

ARCtestnetUI is a **testnet** utility. Arc Testnet USDC has no monetary value and this project
never touches mainnet or real funds. Even so, the faucet server holds a treasury private key, so
key handling and faucet abuse are treated as security concerns.

## Supported versions

This project is pre-1.0; only the latest `main` is supported. Fixes land on `main`.

## Reporting a vulnerability

Please report security issues **privately** — do not open a public issue for an exploitable
vulnerability.

- Use [GitHub private vulnerability reporting](https://github.com/parsec-wallet/ARCtestnetUI/security/advisories/new)
  on this repository, or
- contact the maintainers at the address listed on the
  [parsec-wallet](https://github.com/parsec-wallet) organization profile.

Please include reproduction steps and the affected package/file. Expect an initial response
within a few business days.

## Treasury key handling

The faucet's only secret is `TREASURY_PRIVATE_KEY`:

- It must live **only** in `packages/faucet-server/.env`, which is git-ignored.
- It must never be committed, logged, printed, or returned by any API response.
- It is never shipped to the frontend — `wallet-core` and the demo have no access to it.
- If a treasury key is ever exposed, **rotate it immediately**: generate a new wallet, move any
  remaining testnet USDC, and update `.env`.

## Hardening notes for operators

- Run the faucet behind HTTPS and a restrictive `CORS_ORIGIN`.
- Keep `CLAIM_COOLDOWN_MS` and the per-IP rate limits sized to your treasury.
- The in-memory nonce and rate-limit stores reset on restart; for a public deployment, consider
  backing them with a shared store (e.g. Redis) and a treasury with only modest funds at risk.
