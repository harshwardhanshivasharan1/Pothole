# DeTECT — Setup, Run & Demo Guide

## 1. Prerequisites
Node.js 20+, a Firebase project (Realtime Database), an Ethereum Sepolia wallet with test ETH ([faucet](https://sepoliafaucet.com)), an Infura/Alchemy Sepolia RPC URL. For hardware: ESP32, MPU-6050, NEO-6M-type GPS, Arduino IDE.

## 2. Run the web + bridge
```bash
git clone https://github.com/harshwardhanshivasharan1/Pothole.git && cd Pothole
npm install
cp .env.example .env      # fill every value (see README table)
npm test                  # 117 tests should pass
npm start                 # http://localhost:3000  and  /frontend.html
```
Check `GET /health` and `GET /api/status`.

## 3. Firmware (ESP32)
Wiring: GPS TX→GPIO16, GPS RX→GPIO17, MPU SDA→GPIO21, SCL→GPIO22, VCC/GND shared (3.3 V).
Libraries: ArduinoJson, TinyGPSPlus, MPU6050 (Electronic Cats).
Edit `WIFI_SSID`, `WIFI_PASSWORD`, `FIREBASE_URL`, `FIREBASE_SECRET` in `detect_firmware.ino`. **Never commit real values.**
Bring-up order: set `TEST_WIFI_ONLY` → `TEST_GPS_ONLY` → `TEST_MPU_ONLY` → `TEST_FIREBASE_ONLY` to 1 (one at a time), then all 0 for full mode.
Tuning: `POTHOLE_G_THRESHOLD` (2.5 g), `DEBOUNCE_MS` (4000).

## 4. 2-minute demo script (no hardware needed)
1. `npm start`, open `/frontend.html`.
2. In Firebase console → `potholes` → add a child `{latitude: 18.5204, longitude: 73.8567, severity: 8}` (or run `TEST_FIREBASE_ONLY`).
3. Marker appears instantly (red, High). Terminal logs `submitting` → `confirmed` with tx hash.
4. Paste the hash on `https://sepolia.etherscan.io` to show the on-chain record.
5. Add an invalid record (`severity: 15`) → terminal shows `validation_failed` and no transaction. 

## 5. Troubleshooting
| Symptom | Cause / Fix |
|---|---|
| Server exits "Missing required environment variable" | `.env` incomplete |
| Firebase `DECODER routines` / private key error | Keep quotes and `\n` in `FIREBASE_PRIVATE_KEY` |
| `insufficient funds` | Wallet has no Sepolia ETH |
| Map shows "—" / no markers | Wrong DB URL/project in `firebaseConfig.js`, or rules block read, or path case (`potholes`) |
| ESP32 HTTP -1 / 401 | Wi-Fi down, or wrong DB URL / secret / rules |
| Port in use | change `PORT` |

## 6. ⚠ Must-check before pushing / presenting
1. **Firebase project mismatch.** Backend README and firmware use `e-detection-system-e96dc`, but `firebaseConfig.js` points to `pothole-edetect`. If they really are different databases, the website will never show the hardware's/bridge's data. Pick **one** project and make `.env`, firmware URL and `firebaseConfig.js` agree.
2. **Rotate leaked secrets** (README Security Notice): old commits contained admin keys/RPC credentials. Rotate Firebase key, wallet key, RPC key.
3. **Firebase rules**: allow public read of `potholes`, restrict writes (e.g. validate lat/lon/severity types).
4. Never push `.env`.

## 7. Cleanup commands (duplicates in repo)
```bash
git rm -r frontend            # old copy; src/frontend is the one Express serves
git rm ContractABI.json       # identical to src/backend/contractABI.json
git rm librariesinstall.save  # stray notes
git add -A && git commit -m "docs: add learning/backend/frontend/guide; fix map global & bridge restart duplicates; remove duplicates"
git push
```
