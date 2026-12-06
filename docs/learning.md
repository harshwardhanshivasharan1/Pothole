# DeTECT — Learning Guide (read this first)

> Goal: after this file you can explain the **whole** project in 5 minutes and survive a viva.

## 1. The 30-second pitch
**DeTECT** detects potholes automatically. A vehicle-mounted **ESP32** with an **MPU-6050 accelerometer** and a **GPS** module feels a jolt, works out *where* and *how bad*, and posts it to **Firebase Realtime Database**. Two things then react instantly:
1. The **web dashboard** (MapLibre map) draws a coloured marker — no refresh needed.
2. A **Node.js bridge** copies the record onto an **Ethereum (Sepolia testnet) smart contract**, giving a tamper-proof public record.

## 2. Architecture (end to end)
```
ESP32 + MPU6050 + GPS ──HTTPS POST──▶ Firebase RTDB  /potholes
                                        │            │
                         child_added    │            │ child_added (client SDK)
                                        ▼            ▼
                           Node bridge (bridge.js)   Browser map.js / script.js
                           validate → scale → map    marker + stats + live count
                                        │
                                        ▼
                      Smart contract reportPothole(lat, lon, sev) on Sepolia
```
Each stage is decoupled through Firebase, so the hardware, website and blockchain never talk to each other directly.

## 3. Data contract (the one record everything shares)
```json
{ "latitude": 18.5204, "longitude": 73.8567, "severity": 7 }
```
Stored at path **`potholes/<auto-push-id>`** (lowercase! Firebase is case-sensitive).

## 4. Key concepts & why they were chosen
| Concept | What / Why |
|---|---|
| **Z-axis g-force** | MPU-6050 at ±2 g gives 16384 LSB/g, so `g = raw/16384`. Resting ≈ 1 g. A pothole spikes it above `2.5 g`. |
| **Debounce (4 s)** | One pothole causes many spikes; ignore further ones for 4 s so it is reported once. |
| **Severity 1–10** | Firmware maps peak g → 2, 5, 7 or 9 (<1.5, <2.5, <4, ≥4 g). |
| **Severity 1–5 on-chain** | Contract stores `uint8` 1–5; bridge uses `Math.ceil(sev/2)`. |
| **Coordinate × 10⁷** | Solidity has no floats. `18.5204 → 185204000` (`int256`, so negatives work). 7 decimals ≈ 1 cm precision. |
| **Firebase `child_added`** | Fires once per existing child, then once for every new one → perfect for a live feed. |
| **Admin SDK vs Client SDK** | Backend uses Admin (service account, secret, full access). Browser uses Client config (public; security comes from DB rules). |
| **Why a testnet** | Sepolia ETH is free; same code works on mainnet. |
| **Why blockchain at all** | Immutable, timestamped, publicly verifiable records — authorities can’t quietly edit/delete reports. |
| **Severity bands (UI)** | 1–4 Low (green), 5–7 Medium (amber), 8–10 High (red). |

## 5. Folder map
```
src/backend/   server.js (Express+init)  bridge.js (relay)  helpers.js (pure fns)  contractABI.json
src/frontend/  index.html (landing)  frontend.html (live map)  css/style.css  js/{firebaseConfig,map,script}.js
src/tests/     helpers / bridge / server tests (Vitest, 117 tests)
firmware/      detect_firmware.ino (ESP32)
assets/        images        .github/workflows/ci.yml   .env.example
```

## 6. Engineering practices worth mentioning
- **Secrets in env vars** (`dotenv`), `.gitignore` blocks `.env` and admin-SDK JSON; legacy `backend.js` with leaked keys was removed.
- **CI** (GitHub Actions): runs tests on Node 20 + scans for 64-char hex strings (private keys) and credential files.
- **Pure helper functions** → easy unit/property testing.
- **Fail-fast startup**: server exits if any env var is missing.
- **Error isolation**: one failed transaction never stops the bridge.
- **Firmware test flags** (`TEST_WIFI_ONLY`, `TEST_GPS_ONLY`, …) to verify each subsystem alone.

## 7. VIVA Q&A (likely questions)
**Q1. How does it detect a pothole?** Vertical acceleration from the MPU-6050 exceeds 2.5 g; GPS gives the position; debounce avoids duplicates.
**Q2. How do you avoid false positives (speed bumps)?** Threshold + debounce today. Improvement: add speed from GPS, gyro data, or an ML classifier on a window of samples.
**Q3. Why Firebase, not a normal SQL DB?** Realtime push to every browser without polling; free tier; ESP32 can use plain REST.
**Q4. Why not write straight from ESP32 to the blockchain?** Signing transactions needs a private key and gas; putting that on an in-vehicle device is insecure and heavy. The server holds the key.
**Q5. Why scale coordinates by 1e7?** Solidity lacks floating point; integers are exact and cheap.
**Q6. Why two severity scales?** 1–10 gives UI granularity; on-chain 1–5 saves gas/storage. Converted with `ceil(s/2)`.
**Q7. What does `validateRecord` protect against?** Garbage/malicious data: non-numeric, out-of-range lat/lon, severity not integer 1–10 → rejected before spending gas.
**Q8. Is the Firebase API key in the frontend a leak?** No — client keys are public by design; access is controlled by **Security Rules**. Admin credentials are never in the browser.
**Q9. What happens on server restart?** `child_added` replays old records. The patched bridge skips records with a `txHash` and writes `txHash` back after confirmation, so nothing is double-submitted.
**Q10. Limitations / future work?** No auth on writes (anyone with DB access can post), no deduplication of the same pothole seen by many cars, no contract source in repo, sequential-nonce issue if many records arrive at once, no admin panel / repair status, no ML, single wallet pays all gas.
**Q11. How is it tested?** Vitest unit + property-based tests for helpers (ranges, mapping), bridge (success, validation fail, tx error) and server (env validation, endpoints).
**Q12. What does the smart contract expose?** `reportPothole(int256,int256,uint8)`, `getPothole(i)`, `getPotholeCount()`, public `potholes[]`, event `PotholeReported(timestamp, lat, lon, severity, reporter)`.
**Q13. Which network/library?** Sepolia via JSON-RPC (Infura/Alchemy), `ethers` v6 (`JsonRpcProvider`, `Wallet`, `Contract`).
**Q14. How does the map stay live?** `potholesRef.on('child_added')` creates a `maplibregl.Marker` per record and updates counters.
**Q15. Why MapLibre?** Open-source fork of Mapbox GL, no API token, free OpenFreeMap tiles.

## 8. Know these weak spots before the reviewer finds them
1. Dashboard shows an “⛓ On-Chain” badge for every record even if the tx has not confirmed (could read `onChain` flag now written by the bridge).
2. Firebase project IDs differ across files — see `guide.md` §6 (must be verified).
3. Contract address is hard-coded in `server.js`.
4. Firmware sends `FIREBASE_SECRET` as a query param (legacy secret) — acceptable for a prototype, not production.
