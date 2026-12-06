# DeTECT — Live Demo Runbook

> **Project:** ESP32 + MPU-6050 + GPS → Firebase RTDB → MapLibre dashboard + Ethereum Sepolia smart contract  
> **Demo URL:** `http://127.0.0.1:5502/src/frontend/index.html`  
> **Firebase project:** `pothole-edetect`  
> **Contract:** `0xf4887b5c9f6b39ef93132e606aaa3e8710e310c0` (Sepolia)

---

## ⚠️ Firebase Security Rules — apply before demo

The browser client needs read access on `/potholes`. In the Firebase console
(**pothole-edetect → Realtime Database → Rules**) set:

```json
{
  "rules": {
    "potholes": {
      ".read":  true,
      ".write": "auth != null"
    }
  }
}
```

> This allows anyone to **read** detections (required for the map) while writes
> still require authentication (the firmware uses a database secret).  
> Do **not** set `.write: true` in production.

---

## F. Pre-demo checklist (run 30 minutes before)

- [ ] `.env` exists and has `PRIVATE_KEY`, `RPC_URL`, all `FIREBASE_*` vars filled
- [ ] `npm install` has been run (`node_modules/` exists)
- [ ] `node src/backend/server.js` starts cleanly (see step 1)
- [ ] Firebase Rules updated to the JSON above
- [ ] At least one pothole in the Firebase console (`potholes/` node) so the map is not empty
- [ ] ESP32 is flashed, powered, and shows `[WiFi] Connected` in Serial Monitor
      — if demoing indoors: `#define DEMO_MODE 1` re-flashed
- [ ] Browser hard-refreshed (Ctrl+Shift+R) so cached JS is cleared
- [ ] Sepolia wallet has > 0.01 ETH (check at sepolia.etherscan.io)
- [ ] Screen mirroring / projector connected and resolution set
- [ ] Serial Monitor open at 115200 baud on the ESP32 COM port

---

## Start sequence

### 1. Start the backend

```powershell
cd t:\Pothole
npm start
```

Expected terminal output:
```
Firebase Admin SDK initialized
Ethers provider connected
Bridge listening on potholes
Server listening on port 3000
```

If you see `Missing required environment variable` → open `.env` and fill the missing key.

### 2. Open the landing page

In VS Code open `src/frontend/index.html` → click **Go Live** (Live Server extension).  
Browser opens at `http://127.0.0.1:5502/src/frontend/index.html`.

### 3. Open the live map

Click the **"Launch Live Map"** or **"Open Full Map"** button on the landing page.  
`frontend.html` opens — you should see the dark MapLibre map centred on Pune.  
The stats panel should show numbers (not `—`) within 2–3 seconds if Firebase rules are set correctly.

---

## A. Plot a pothole manually via Firebase Console

**Use this to show the full pipeline without hardware.**

1. Go to [console.firebase.google.com](https://console.firebase.google.com) → **pothole-edetect** → **Realtime Database**
2. Hover over the root node → click **+** → type `potholes` → click **+** again
3. Click the **+** next to `potholes` to push a new child (Firebase generates the key)
4. Add exactly three fields — **set type to NUMBER for each**:

| Field | Type | Example values by severity band |
|---|---|---|
| `latitude` | Number | see table below |
| `longitude` | Number | see table below |
| `severity` | Number | see table below |

**Ready-to-use examples:**

| Location | latitude | longitude | severity | Band | Marker colour |
|---|---|---|---|---|---|
| Shivajinagar | 18.5308 | 73.8475 | 3 | Low (1–4) | 🟢 Green |
| Hinjewadi | 18.5912 | 73.7389 | 6 | Medium (5–7) | 🟠 Amber |
| Hadapsar | 18.5089 | 73.9260 | 9 | High (8–10) | 🔴 Red |
| Viman Nagar | 18.5679 | 73.9143 | 7 | Medium (5–7) | 🟠 Amber |

**What to expect:**

- **Map** — a coloured dot appears at the coordinates within ~1 second
- **Stats panel** — Total count increments, Avg Severity updates, Low/High counters update
- **Recent Detections list** — new row appears at the top; click it to `flyTo` that marker
- **Terminal** prints:
  ```
  {"event":"submitting","key":"-Nxxx...","severity":6}
  {"event":"confirmed","key":"-Nxxx...","hash":"0xabc...","block":7654321}
  ```
- Copy the `hash` value and open `https://sepolia.etherscan.io/tx/<hash>` to verify the on-chain record

---

## B. Trigger via ESP32 shake

**Prerequisites — wiring check:**

| ESP32 pin | MPU-6050 pin |
|---|---|
| 3.3 V | VCC |
| GND | GND |
| GPIO 21 | SDA |
| GPIO 22 | SCL |

GPS module: GPIO 16 (RX) ← GPS TX, GPIO 17 (TX) → GPS RX.

**How to shake:**

- Hold the breadboard firmly and give a sharp downward flick — not a slow tilt
- You need to exceed **2.5 g** on the Z axis
- Think: the force you'd feel going over a speed bump at 40 km/h
- Typical hand-shake produces 1–1.5 g; a sharp table-knock produces 3–5 g

**Severity the firmware reports:**

| Peak g-force | Severity returned | Band |
|---|---|---|
| < 1.5 g | 2 | Low |
| 1.5 – 2.5 g | 5 | Medium |
| 2.5 – 4.0 g | 7 | Medium |
| ≥ 4.0 g | 9 | High |

**Serial Monitor output on a successful detection:**

```
[DeTECT] Pothole detected! g=3.142  sev=7  gps=valid
[Firebase] POST  lat=18.530800  lon=73.847500  sev=7
[Firebase] ✓ Response 200: {"name":"-Nxxx..."}
```

Indoor (DEMO_MODE 1, no GPS fix):
```
[DeTECT][DEMO] g=3.142  sev=7  loc=Shivajinagar (18.530800, 73.847500)
[Firebase] ✓ Response 200: {"name":"-Nxxx..."}
```

**4-second debounce:** shake again immediately — the Serial Monitor shows the
threshold exceeded but no POST fires. Wait 4 s and shake again; the POST fires.

**Dashboard** updates identically to section A above.

---

## C. Repeat 3–4 times — final dashboard state

Add all four locations from the table in section A. Expected final state:

| Stat | Value |
|---|---|
| Total Detected | 4 |
| Avg Severity | 6.3 |
| Low Risk | 1 |
| High Risk | 1 |
| Map markers | 1 green, 2 amber, 1 red spread across Pune |

Click each row in the **Recent Detections** list → map animates `flyTo` that
marker at zoom 16 with a 1.2-second transition.

---

## D. Validation demo (severity out of range)

In the Firebase console add a pothole with `severity = 15`.

Terminal prints immediately:
```
{"event":"validation_failed","key":"-Nyyy...","reason":"severity invalid: 15"}
```

**No transaction is sent** — `contract.reportPothole` is never called.  
The marker does **not** appear on the map (map.js also silently ignores it because the
marker is never added when the bridge rejects it before Firebase write-back).

---

## E. Troubleshooting table

| Symptom | Likely cause | Fix |
|---|---|---|
| Stats show `—`, no markers | Firebase Rules deny read | Set `.read: true` on `potholes` node |
| Stats show `—` only on refresh | `databaseURL` wrong | Check `firebaseConfig.js` → must be `pothole-edetect-default-rtdb` |
| No tx confirmed in terminal | Insufficient Sepolia ETH | Top up at sepoliafaucet.com |
| `tx_error: could not coalesce error` | RPC TLS / QuickNode issue | Swap `RPC_URL` to `https://rpc.sepolia.org` temporarily |
| ESP32 `[Firebase] ✗ HTTP error -1` | No Wi-Fi / wrong SSID | Check `WIFI_SSID` / `WIFI_PASSWORD` in firmware |
| ESP32 `[Firebase] ✗ HTTP error 401` | Wrong or missing database secret | Check `FIREBASE_SECRET` in firmware matches Firebase console |
| Map tiles blank / grey | OpenFreeMap CDN down | Switch style to `positron` via the map style buttons |
| `Missing required environment variable` on npm start | `.env` incomplete | Copy `.env.example` → `.env` and fill all values |

**30-second fallback if ESP32 fails:**  
Use Firebase Console to manually push a record (section A). The full
Firebase → bridge → Ethereum → dashboard pipeline still runs live.

**30-second fallback if QuickNode RPC fails:**  
Add `RPC_URL=https://rpc.sepolia.org` to `.env`, restart with `npm start`.
This is a free public RPC — rate-limited but sufficient for a demo.

---

## Files changed in this session

| File | What changed |
|---|---|
| `firmware/detect_firmware/detect_firmware.ino` | Added `DEMO_MODE` flag + 5 fixed Pune demo coordinates; original threshold/debounce/GPS behaviour unchanged |
| `docs/demo.md` | This file (new) |
| `frontend/index.html` | Synced from `src/frontend/` — fixed CSS/JS paths, old Firebase DB URL removed |
| `frontend/frontend.html` | Synced from `src/frontend/` — added `firebaseConfig.js` + `map.js` script tags |
| `frontend/js/firebaseConfig.js` | Added (was missing) — `pothole-edetect` project config |
| `frontend/js/map.js` | Added (was missing) — full map dashboard logic |
| `frontend/js/script.js` | Synced from `src/frontend/` — uses canonical `potholes` path |
| `frontend/assets/*.png` | Added (was missing) — 5 area photos for the tested-zones section |
| `.gitignore` | Added `backend.js` to prevent re-commit of legacy file with secrets |
| `backend.js` | Deleted from git tracking (contained hardcoded private key + RPC API key) |
