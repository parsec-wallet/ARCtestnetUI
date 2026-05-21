# ARCtestnetUI

[![CI](https://github.com/parsec-wallet/ARCtestnetUI/actions/workflows/ci.yml/badge.svg)](https://github.com/parsec-wallet/ARCtestnetUI/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

A **modular, wallet-agnostic testnet utility** that lets anyone receive
[Arc Testnet](https://docs.arc.network) USDC in a **single click**.

It plugs into any EVM browser wallet that exposes an EIP-1193 provider — MetaMask, Coinbase
Wallet, Rabby, Brave, and others — and fully automates the flow from request to receipt:

```
connect wallet  ->  switch to Arc Testnet  ->  sign request  ->  faucet sends USDC  ->  explorer link
```

The user proves control of their address by signing a message; a backend faucet verifies that
signature, recovers the signer, and sends USDC **to exactly that proven address**. Feedback
includes a clickable link to the real on-chain transaction on the Arc Testnet explorer.

Grounded in the lablab.ai tutorial
*[Getting Started with Arc Testnet: Send USDC with ethers.js](https://lablab.ai/ai-tutorials/getting-started-with-arc-testnet-send-usdc-with-ethersjs)* —
USDC is dispensed via the ERC-20 `transfer()` interface on Arc's USDC system contract.

---

## Why can't I just click a button and get Arc testnet tokens?

Short answer: **as an end user of this app, you essentially can.** That is exactly what this UI
delivers — connect your wallet, click once, sign a *free* message, and the tokens arrive. The
signature costs no gas and is **not a credential or a payment**; it is cryptographic proof that
you control the address, so the faucet cannot be drained by a bot spamming other people's
addresses.

The friction people run into is on the **supply side**, not the user side:

1. **Tokens have to come from somewhere.** A faucet pays out of a **pre-funded treasury wallet**.
   Someone — the operator who deploys this faucet — has to fund that wallet *first*. An empty
   treasury can't dispense anything.
2. **The upstream supply is gated too.** The treasury's USDC comes from
   **[Circle's official faucet](https://faucet.circle.com)**, which itself limits ~20 USDC per
   address per 2 hours per chain and uses bot protection. Circle's programmatic
   `POST /v1/faucet/drips` API requires a **mainnet-upgraded (paid) account**. There is no
   infinite, credential-free tap anywhere in the chain.
3. **Any public faucet must resist abuse.** If a faucet handed tokens to anyone with no proof and
   no limits, bots would empty it within minutes. So every faucet enforces proof-of-control (the
   signature), a per-address cooldown, and per-IP rate limiting. These limits exist to keep a
   **finite, shared pot** usable for everyone — not to gatekeep you.

So: end users get the one-click experience. The "I can't just get tokens" feeling is really
about token *supply* and *anti-abuse* — see [POLICY.md](./POLICY.md) for the full faucet policy
and the upstream Circle limits.

---

## Credentials & configuration

There are two audiences, and the credential requirements are very different.

### End user (claiming tokens) — **no credentials**

You need **only an EVM browser wallet**. No sign-up, no API key, no email, and **no gas** — the
USDC you receive is itself Arc's gas token. Your single action is one free `personal_sign`
signature, which proves address ownership and authorizes nothing else.

### Operator (running the faucet) — **one secret**

To deploy the faucet you must provide exactly one secret: a **treasury wallet private key**,
funded with Arc Testnet USDC. Everything else is non-secret configuration.

| Variable | Secret? | Purpose | Default |
|---|---|---|---|
| `TREASURY_PRIVATE_KEY` | **YES — secret** | Private key of the pre-funded wallet that sends USDC. Generate with `cast wallet new`; fund at [faucet.circle.com](https://faucet.circle.com). | _(required)_ |
| `ARC_TESTNET_RPC_URL` | no | Arc Testnet JSON-RPC endpoint. | `https://rpc.testnet.arc.network` |
| `USDC_ADDRESS` | no | USDC system contract on Arc. | `0x3600000000000000000000000000000000000000` |
| `FAUCET_AMOUNT_USDC` | no | USDC sent per successful claim. | `0.5` |
| `CLAIM_COOLDOWN_MS` | no | Per-address cooldown between claims. | `86400000` (24h) |
| `NONCE_TTL_MS` | no | How long an issued challenge stays valid. | `300000` (5m) |
| `CORS_ORIGIN` | no | Allowed browser origin (the demo app). | `http://localhost:5173` |
| `EXPLORER_BASE_URL` | no | Explorer base URL for transaction links. | `https://testnet.arcscan.app` |
| `IP_RATE_LIMIT_WINDOW_MS` / `IP_RATE_LIMIT_MAX` | no | Per-IP rate limiting. | `900000` / `20` |

The `TREASURY_PRIVATE_KEY` lives **only** in `packages/faucet-server/.env` (git-ignored). It is
never shipped to the frontend, never logged, and never returned by the API. See
[`packages/faucet-server/.env.example`](./packages/faucet-server/.env.example).

**No Circle API key is required** for this self-hosted treasury model. A Circle API key would
only be needed if you re-wired the backend to proxy Circle's `/v1/faucet/drips` endpoint — and
that endpoint requires a mainnet-upgraded Circle account. See [POLICY.md](./POLICY.md).

The demo frontend has one non-secret setting, `VITE_FAUCET_URL`
([`apps/demo/.env.example`](./apps/demo/.env.example)), pointing at the faucet server.

---

## Architecture

A small npm-workspaces monorepo, ethers v6 throughout.

| Package | Role |
|---|---|
| [`packages/shared`](./packages/shared) | Shared request/response types for the faucet API. |
| [`packages/wallet-core`](./packages/wallet-core) | Framework-agnostic EIP-1193 / EIP-6963 wallet module (browser). |
| [`packages/faucet-server`](./packages/faucet-server) | Automated ethers v6 faucet API (Node + Express). |
| [`apps/demo`](./apps/demo) | Single-click demo wiring the module to the faucet. |

### Arc Testnet reference

| Field | Value |
|---|---|
| Chain ID | `5042002` (`0x4cef52`) |
| RPC | `https://rpc.testnet.arc.network` |
| Explorer | `https://testnet.arcscan.app` |
| USDC contract | `0x3600000000000000000000000000000000000000` (6 decimals) |
| Native gas token | USDC (18 decimals) |
| Circle faucet | `https://faucet.circle.com` |

---

## Quick start

Prerequisites: **Node.js ≥ 18**. [Foundry](https://book.getfoundry.sh) is recommended for
generating the treasury wallet.

```bash
git clone https://github.com/parsec-wallet/ARCtestnetUI.git
cd ARCtestnetUI
npm install

# Configure the faucet treasury
cp packages/faucet-server/.env.example packages/faucet-server/.env
cast wallet new                       # generate a treasury keypair (Foundry)
# put the printed private key into packages/faucet-server/.env as TREASURY_PRIVATE_KEY
# then fund the printed address at https://faucet.circle.com (Arc Testnet -> USDC)

npm run dev                           # starts the faucet API + the demo
```

Open the demo (printed by Vite, e.g. `http://localhost:5173`), pick a wallet, and click
**Claim Arc Testnet USDC**.

```bash
npm run typecheck    # strict type-check across all packages
npm run build        # build all packages
```

---

## Using the wallet module

`@arc-faucet/wallet-core` is framework-agnostic — it works against any EIP-1193 provider and has
no React/Vue dependency. The whole claim is one call:

```ts
import { discoverWallets, runClaimFlow } from '@arc-faucet/wallet-core';

const wallets = await discoverWallets();           // EIP-6963 discovery (+ window.ethereum)

const result = await runClaimFlow({
  provider: wallets[0].provider,                   // any EIP-1193 wallet
  faucetBaseUrl: 'http://localhost:8787',
  onState: (e) => console.log(e.state),            // connecting -> ... -> confirmed
});

console.log(result.txHash, result.explorerUrl);
```

`runClaimFlow` orchestrates connect → ensure Arc Testnet → request challenge → sign → submit,
emitting a `ClaimStateEvent` for every transition so any UI can render progress.

---

## Faucet API reference

Base URL defaults to `http://localhost:8787`.

### `POST /api/faucet/challenge`
Request body `{ "address": "0x..." }`. Returns a single-use `ChallengeResponse`
`{ nonce, message, issuedAt, expiresAt }` — `message` is the exact string the wallet must sign.

### `POST /api/faucet/claim`
Request body `{ "address", "nonce", "signature" }`. The server recovers the signer with
`verifyMessage`, requires it to equal `address`, then sends USDC and waits for confirmation.
Returns `ClaimResponse` `{ status: "confirmed", txHash, explorerUrl, amount, recipient }`.

### `GET /health`
Returns the treasury address and its current USDC balance — an operator readiness check.

### Error codes
Errors return `{ error, message }` with one of:
`BAD_REQUEST`, `INVALID_SIGNATURE`, `ADDRESS_MISMATCH`, `NONCE_UNKNOWN`, `NONCE_EXPIRED`,
`NONCE_USED`, `RATE_LIMITED`, `TREASURY_INSUFFICIENT`, `RPC_ERROR`.

---

## Security

- The treasury private key lives only in `packages/faucet-server/.env` (git-ignored) — never in
  the frontend, never logged, never in an API response.
- Challenge nonces are **single-use** with a TTL (replay protection).
- **Per-address cooldown** plus **per-IP rate limiting** guard the treasury.
- Tokens are sent to the address recovered from the signature, asserted to equal the claimed
  address — never to an unverified address.
- The treasury balance is checked before any transaction is broadcast.

Report vulnerabilities per [SECURITY.md](./SECURITY.md).

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the development workflow. The faucet policy and the
data it handles are documented in [POLICY.md](./POLICY.md).

## License

[MIT](./LICENSE) © Parsec Wallet
