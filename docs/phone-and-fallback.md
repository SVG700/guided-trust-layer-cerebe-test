# Running on the real phone, and the no-internet fallback

Not yet tested on a real phone. Do sections 1 and 2 **tonight**; they are the two biggest unknowns.

## 1. Kannada voice on the phone (5 minutes)

1. Android **Settings → search "Text-to-speech"** → Preferred engine: **Speech Services by Google**.
2. Tap the ⚙️ next to it → **Install voice data** → **Kannada (India)** → download.
3. In the app, the home screen shows a red note if no Kannada voice is found. If the note is gone and the confirm screen speaks, you're done.

If Kannada can't be installed: the words are always on screen, large. Say the line out loud yourself during the demo, and tell the judges production would ship recorded audio.

## 2. The app on your phone with Expo Go (15 minutes)

1. Install **Expo Go** from the Play Store.
2. Laptop and phone on the **same network**. Venue Wi-Fi often blocks devices from seeing each other; if so, use the laptop hotspot (section 3).
3. Allow the two ports through Windows Firewall once. Open **PowerShell as Administrator**:

```powershell
New-NetFirewallRule -DisplayName "GTL demo" -Direction Inbound -Protocol TCP -LocalPort 8080,8081 -Profile Private,Public -Action Allow
```

4. Start the backend (`npm run dev` in `backend`), then in `mobile`:

```powershell
npx expo start
```

5. Scan the QR code it prints with Expo Go. The app finds the backend on the same laptop automatically (port 8080). If it says it can't reach the server, open ⚙️ Settings and type `http://<laptop IP>:8080` (`ipconfig` shows the IP).

If Expo Go says the project needs a newer or older SDK: update Expo Go from the Play Store. The project uses Expo SDK 58.

## 3. No internet at the venue: laptop hotspot

1. Windows **Settings → Network & internet → Mobile hotspot → On**. Note the name and password.
2. Connect the phone to that hotspot.
3. On the laptop, run the backend (`npm run dev` in `backend`). Its database is built in and in memory: nothing else needed.
4. In the app: ⚙️ Settings → `http://192.168.137.1:8080` → **Save and connect** → it should say ✓ Connected.
5. Dashboard on the laptop: http://localhost:8080

**Reset between runs:** stop the backend (Ctrl+C) and start it again. All demo data reloads fresh.

## 4. An installable APK (optional, Day 2 by noon)

So the demo doesn't depend on Expo's dev server. Needs a free Expo account, which you create yourself.

```powershell
npx eas-cli@latest login
```
```powershell
npx eas-cli@latest build -p android --profile preview
```

The cloud build takes 10–30 minutes (queue times vary). Install the APK from the link it gives. The APK allows plain HTTP, so the hotspot address works. Settings in the app switch between the laptop and Render without rebuilding.

Run both commands from the `guided-trust-layer/mobile` folder.

## 5. Showing the real UPI hand-off to the judges

After a payment passes the check (SAFE TO CONTINUE, or ON HOLD then approved by Ravi), tap **Continue to UPI app**, then **Open my UPI app**. The app opens a standard UPI payment link built from the exact QR that was checked, for example:

```
upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=500.00&cu=INR&tn=Checked%20by%20Guided%20Trust
```

What happens on the phone:

- **No default UPI app set:** Android shows the "Open with" list of every UPI app installed (GPay, PhonePe, Paytm, BHIM...). This is the moment to show the judges.
- **A default UPI app is already set:** Android skips the list and opens that app directly. To get the list back: Settings → Apps → (that UPI app) → Open by default → Clear defaults. Do this before the demo.
- **No UPI app installed:** the screen says so. Nothing breaks.

Honest limits, say them if asked:

- The demo QR addresses (`@demobank`) are made up, so the UPI app will show the name and amount, then refuse the address or fail at the PIN step. **No money can move.** Do not enter your real PIN on stage.
- Guided Trust never sees the PIN and never moves money; the PIN is typed only inside the UPI app.
- To show a hand-off that the UPI app accepts, you would scan a real merchant's QR, which the registry does not know, so it would be checked as an unknown payee. Don't do this on stage.
- The laptop web preview cannot open UPI apps; only the Android app (Expo Go or the APK) can.
- Building the APK needs your own free Expo account and its cloud build; it has not been built or tried on a real phone from this laptop yet.
