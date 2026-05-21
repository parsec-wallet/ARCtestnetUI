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

## Participant key handling — non-custodial standard

A *participant's* private key must never be compromised. This project follows a strict
non-custodial standard:

- When a participant chooses "generate a wallet", the keypair is created **only in their
  browser** (viem, client-side). It is never derived from a server value.
- The private key is **never transmitted** — no faucet endpoint receives, accepts, or returns
  a participant private key. The API surface is addresses and signatures only.
- The key is **never logged or persisted** by the app, server, or any storage.
- The participant is given the key directly: shown in the UI to copy, and offered as a
  **passphrase-encrypted keystore** download (`ethers` keystore JSON) for safe keeping.
- Signing for a generated wallet happens locally in the browser; the key stays in page memory
  for the session only.

## Treasury key handling

The treasury wallet is the faucet's funding source. There are two cases:

- **`treasury.demo.json`** is a *deliberate, committed, public throwaway* — a zero-setup demo
  treasury. It is testnet-only, holds no value, and anyone may drain it. Never send real funds
  to it and never reuse its key. It is intentionally **not** a secret.
- **`TREASURY_PRIVATE_KEY`** (a production treasury) **is** a secret:
  - it must live **only** in `packages/faucet-server/.env`, which is git-ignored;
  - it must never be committed, logged, printed, or returned by any API response;
  - it is never shipped to the frontend — `wallet-core`, `widget`, and the demo never see it;
  - if it is ever exposed, **rotate it immediately** — generate a new wallet, move any
    remaining testnet USDC, and update `.env`.

## Hardening notes for operators

- Run the faucet behind HTTPS and a restrictive `CORS_ORIGIN`.
- Keep `CLAIM_COOLDOWN_MS` and the per-IP rate limits sized to your treasury.
- The in-memory nonce and rate-limit stores reset on restart; for a public deployment, consider
  backing them with a shared store (e.g. Redis) and a treasury with only modest funds at risk.
