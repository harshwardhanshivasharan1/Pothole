# Backend Documentation (`src/backend/`)

Runtime: Node.js 20, CommonJS. Deps: `express`, `firebase-admin`, `ethers` v6, `dotenv`.

## server.js — entry point
Order matters:
1. `require('dotenv').config()` first.
2. **Validate** `FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_DATABASE_URL, RPC_URL, PRIVATE_KEY` → `process.exit(1)` if any missing.
3. `admin.initializeApp(cert(...))` — private key has `\\n` replaced by real newlines.
4. `JsonRpcProvider(RPC_URL)` → `Wallet(PRIVATE_KEY)` → `Contract(address, ABI, wallet)`.
5. Express routes: `GET /health` → `{status:'ok', timestamp}`; `GET /api/status` → `{bridge, network:'sepolia', contractAddress}`; static `src/frontend/` at `/`; `/assets` → repo `assets/`.
6. `startBridge(db, contract)`; then `app.listen(PORT||3000)`; bind errors are fatal.
Exports `{app, server}` for tests.

## bridge.js — Firebase → Ethereum relay
```
ref('potholes').on('child_added', async snap => {
  skip if record.txHash                      // already relayed (restart safety)
  validateRecord → warn+return if invalid
  lat,lon = scaleCoordinate(...) ; sev = mapSeverityToChain(...)
  tx = await contract.reportPothole(lat, lon, sev)
  receipt = await tx.wait()                  // wait for 1 confirmation
  snap.ref.update({txHash, onChain:true})    // write-back
  catch → log tx_error, never rethrow        // bridge keeps running
})
```
Logs are one-line JSON (`submitting`, `confirmed`, `validation_failed`, `tx_error`) so they are grep/parse friendly.

## helpers.js — pure functions
| Function | Behaviour |
|---|---|
| `validateRecord(r)` | object; lat finite in [-90,90]; lon finite in [-180,180]; severity integer in [1,10]. Returns `{valid, reason?}` |
| `scaleCoordinate(v)` | `Math.round(v*1e7)` |
| `mapSeverityToChain(s)` | `Math.ceil(s/2)` → 1–5 |
| `getSeverityBand(s)` | Low 1–4 / Medium 5–7 / High 8–10 |

## Smart contract (ABI in `contractABI.json`)
- `reportPothole(int256 latitude, int256 longitude, uint8 severity)` — state-changing, costs gas
- `getPothole(uint256)`, `getPotholeCount()`, `potholes(uint256)` — free reads
- Event `PotholeReported(timestamp, latitude, longitude, severity, reporter)`
- Deployed on **Sepolia** at the address in `server.js`. ⚠ Solidity source is not in the repo — add it (`contracts/PotholeRegistry.sol`).

## Tests (`src/tests/`, Vitest)
`helpers.test.js` (boundaries + property tests), `bridge.test.js` (success / invalid / tx-error with mocked db & contract), `server.test.js` (env validation + endpoints). Run `npm test` → 117 pass.

## Known limitations
- Many simultaneous records from one wallet can cause **nonce collisions** → queue transactions sequentially for production.
- Contract address hard-coded (suggest `CONTRACT_ADDRESS` env var).
- No auth/rate-limit on the status endpoints; no duplicate-pothole detection.
