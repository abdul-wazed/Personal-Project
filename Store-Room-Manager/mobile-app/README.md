# Store Room app – step-by-step setup guide

This folder has everything for the Android and iPhone app:

| File / folder | What it is |
|---|---|
| `supabase/schema.sql` | Creates the online database, logins and security rules |
| `App.js`, `src/` | The app itself |
| `app.json` | App name, package name and camera permission texts |
| `eas.json` | Build settings (Android APK and iPhone) |

You'll do it in 6 parts. Parts 1–4 take about an hour the first time.

---

## Part 1 – Install the tools on your computer (Windows or Mac)

1. Install **Node.js LTS** from https://nodejs.org (click the LTS button, run the installer with default options).
2. Open a terminal:
   - Windows: press Start, type **PowerShell**, open it.
   - Mac: open **Terminal**.
3. Check it works. Type each line and press Enter:
   ```
   node -v
   npm -v
   ```
   You should see version numbers.
4. Install **Expo Go** from the Play Store / App Store on your own phone. It is used for testing.
5. Create a free account at https://expo.dev (needed later to build the APK).

## Part 2 – Create the database (Supabase)

1. Go to https://supabase.com, sign up (free), click **New project**.
   - Name: `storeroom`
   - Database password: make a strong one and save it somewhere safe.
   - Region: **Europe (Frankfurt)** or another EU region.
2. Wait until the project is ready (1–2 minutes).
3. Left menu → **SQL Editor** → **New query**.
4. Open `supabase/schema.sql` from this folder in Notepad / TextEdit, select all, copy, paste into Supabase, click **Run**.
   You should see "Success. No rows returned".
5. Left menu → **Authentication** → **Sign In / Providers** (or Settings) → **Email**:
   - Turn **off** "Confirm email". (Your admin approves every new person anyway, and this avoids email links that don't open the app.)
   - Save.
6. Left menu → **Project Settings** → **API** (or **API Keys**). Keep this page open; you need the **Project URL** and the **anon / publishable key** in Part 3.

> Important: the **first person who creates an account becomes admin.** Do Part 4 yourself straight away, before telling staff.

## Part 3 – Create the app project and copy these files in

In the terminal, go to a folder where you keep projects, e.g. Documents:

```
cd Documents
npx create-expo-app@latest storeroom --template blank
cd storeroom
npx expo install expo-camera expo-haptics expo-image-picker expo-web-browser @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill react-native-safe-area-context
```

(If it asks "Need to install the following packages… Ok to proceed?", type `y` and Enter.)

Now copy from this download into the new `Documents/storeroom` folder, replacing files when asked:

- `App.js`
- `app.json`
- `eas.json`
- the whole `src` folder

Then:

1. Open `src/config.js` in Notepad / TextEdit and paste your **Project URL** and **anon / publishable key** from Part 2 between the quotes. Save.
2. Open `app.json` and change `com.yourcompany.storeroom` (it appears twice) to something unique for you, e.g. `fi.mycompany.storeroom`. Use only lowercase letters, numbers and dots. **Don't change it after your first build.**

## Part 4 – Test on your own phone (no build needed)

```
npx expo start
```

A QR code appears in the terminal.

- Android: open **Expo Go** → "Scan QR code".
- iPhone: open the normal **Camera** app and point it at the QR code.

The phone and computer must be on the same Wi-Fi. If it doesn't connect, stop with `Ctrl + C` and run `npx expo start --tunnel`.

In the app:

1. Tap **New account**, enter your name, email and a password. You are now the **admin**.
2. Go to **More → Admin**:
   - Add store locations (Level 1, Level 2, KTY…).
   - Add items, or use **Import list** to paste them from Excel.
   - Add links to your other work websites.
3. Ask one colleague to create an account in the app. They show up under **Waiting for approval** in Admin. Tap **Review**, choose Employee or Supervisor (and their supervisor), and tap **Approve**.
4. Try scanning: point the corner camera at a product barcode. A known item goes into the list; an unknown one asks you to register it.

When you change any code, the phone reloads automatically while `npx expo start` is running.

## Part 5 – Make the Android APK and share it

```
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

- First time it asks to create a project and an Android "keystore": answer **yes** to both (Expo keeps the keystore safe for you).
- The build runs in Expo's cloud and takes about 10–20 minutes. When finished it shows a **link to the .apk file**.
- Download the APK and share it (email, WhatsApp, Google Drive, Teams).

Staff install it:
1. Open the APK file on the Android phone.
2. Android asks to allow "Install unknown apps" for the app they opened it from (e.g. Chrome or Files). Allow it.
3. Tap **Install**. Then open **Store Room**, create an account, and wait for your approval.

**Updating later:** change the `"version"` in `app.json` (e.g. `1.0.1`), run the same build command again, share the new APK. Installing it over the old one keeps everyone's login.

## Part 6 – iPhone

There is **no APK-style file for iPhone.** Apple only allows installing through their systems, and you need the **Apple Developer Program** (99 USD per year, https://developer.apple.com/programs/). You don't need a Mac – Expo builds in the cloud.

Enrol as an **organisation** if possible (you need your company's D-U-N-S number, free from Apple's lookup page). It looks more trustworthy to staff and is needed for "unlisted" distribution.

**Step A – TestFlight (start here, quickest)**

```
npx eas-cli@latest build -p ios --profile production
npx eas-cli@latest submit -p ios
```

It asks you to sign in with your Apple Developer account and creates everything needed. Then in https://appstoreconnect.apple.com:

1. Open your app → **TestFlight** tab → **External Testing** → create a group, e.g. "Staff".
2. Add the build. Apple does a short beta review (usually within a day). Give them a demo login: create an approved employee account for Apple in Admin and write its email and password in the review notes.
3. Turn on **Public Link** and share it with iPhone staff. They install **TestFlight** from the App Store, open the link, and tap Install.

Each TestFlight build works for **90 days**, so upload a new build at least every ~2 months (the same two commands).

**Step B – Unlisted App Store app (long-term, no 90-day limit)**

When the app is stable:

1. Submit the app for normal App Review in App Store Connect, with a note that it is for **unlisted distribution** for your staff, plus the demo login.
2. Fill in Apple's unlisted app request form (linked from Apple's "Unlisted app distribution" page).
3. Once approved, you get a normal App Store link that only works for people who have it. Staff install and update like any app.

---

## Everyday use

- **Scanner:** the camera in the corner is on whenever the app is open. Tap **Scanner** on it to make it bigger. Hold a barcode in front for one count; move it away and back to count another, or use **+ / −** or type the number.
- **Take items:** scan → check the location → optionally write what it's for → **Confirm take-out**.
- **Stock in** (supervisors): More → Stock in → scan the delivery → **Add to stock**.
- **Counting:** Stock → tap an item → **Count stock** to correct the system to what is on the shelf.
- **Team board:** supervisors see each person's photo and what they are doing now; tap a card to set a status or assign a job.
- **Jobs:** employees tap **Start** and **Mark done**; supervisors rate finished jobs with stars after checking.
- **Weekly report:** Report → choose the week → **Share report** sends a CSV you can open in Excel.
- **Feature switches:** More → Admin → Features.

## If something goes wrong

| Problem | Fix |
|---|---|
| "Connection problem" bar in the app | Check `src/config.js` has the right URL and key, and the phone has internet. |
| You signed up but you are "Waiting for approval" | Someone else signed up first and became admin. In Supabase → Table Editor → `profiles`, set your `role` to `admin` and theirs to `pending`. |
| Camera shows "Tap to allow the camera" | Allow it, or go to the phone's Settings → Apps → Store Room → Permissions → Camera. |
| Expo Go can't connect | Run `npx expo start --tunnel`. |
| Barcode not recognised | Make sure the item's barcode in Admin matches exactly what the camera reads (shown in the message). |

## Limits to know

- Keep the phone screen on and well lit for fast scanning; very shiny or damaged labels can be slow.
- Free Supabase projects pause after a week with no use; any use wakes them. For daily office use the free plan is usually fine; the Pro plan (about 25 USD/month) removes the pause and adds daily backups.
- Photos are stored small (for the team board), not as full-size pictures.
