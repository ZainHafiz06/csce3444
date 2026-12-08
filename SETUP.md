# nite — production setup

nite is an Expo (React Native) app backed by **Firebase** (Auth, Firestore, Cloud Functions, Hosting)
and **Google Maps Platform** (Routes, Places, Maps SDKs).

```
nite/        Expo app (iOS + Android)
functions/   Cloud Functions (TypeScript) — directions proxy, email codes, safety alerts, push, AI plan
hosting/     Public web page for live trip links (https://<project>.web.app/t/<id>)
firestore.rules · firestore.indexes.json · firebase.json
scripts/seed.mjs   Seeds sample events and pickup spots
```

## 1. Accounts you need

| Service | Why | Cost note |
|---|---|---|
| Firebase (Blaze plan) | Auth, Firestore, Functions, Hosting. Functions + outbound calls require Blaze. | Free tier covers early usage |
| Google Cloud (same project) | Maps SDK for iOS/Android, **Routes API**, **Places API (New)** | Pay-as-you-go; set budget alerts |
| Expo / EAS | Cloud builds, store submission, OTA updates | Free tier OK |
| Discord application (optional) | Discord sign-in | Free; needs a client id + secret (see Sign-in below) |
| Twilio | SMS to trusted contacts when a check-in expires | Needs a verified sender number |
| Apple Developer + Google Play Console | Store release | $99/yr · $25 once |

## 2. Firebase project

```bash
npm i -g firebase-tools && firebase login
firebase projects:create <id>            # or use the console; upgrade to Blaze
# edit .firebaserc -> your project id
```

Console → **Authentication → Sign-in method → Email/Password: enable.**
Console → **Project settings → Your apps → Add Web app**; copy the config into `nite/.env`
(see `nite/.env.example`).

Deploy rules + indexes (includes the TTL policies for `ghostPosts`, `trips`, `rateLimits`, `emailCodes`):

```bash
firebase deploy --only firestore
```

## 3. Google Maps Platform

In Google Cloud (same project) enable: **Maps SDK for iOS**, **Maps SDK for Android**,
**Routes API**, **Places API (New)**. Create **three keys**:

1. **Server key** → restrict to Routes API + Places API (New). Store as a secret (below). Never put it in the app.
2. **iOS key** → restrict to the Maps SDK for iOS and your bundle id → `GOOGLE_MAPS_IOS_API_KEY`.
3. **Android key** → restrict to Maps SDK for Android, package name + SHA-1 → `GOOGLE_MAPS_ANDROID_API_KEY`.

## 4. Functions secrets

```bash
cd functions && npm install
firebase functions:secrets:set GOOGLE_MAPS_SERVER_KEY
firebase functions:secrets:set DISCORD_CLIENT_SECRET   # only if you enable Discord sign-in
firebase functions:secrets:set TWILIO_ACCOUNT_SID
firebase functions:secrets:set TWILIO_AUTH_TOKEN
firebase functions:secrets:set TWILIO_FROM          # e.g. +14695550123
```

Every secret above must exist before the first deploy (use a placeholder for services you aren't enabling yet).
Discord: also put `DISCORD_CLIENT_ID=<id>` in `functions/.env`.
Then: `firebase deploy --only functions,hosting`.

## 5. Seed content

```bash
cd functions && npm i && cd ..
GOOGLE_APPLICATION_CREDENTIALS=/path/key.json GCLOUD_PROJECT=<id> node scripts/seed.mjs
```

Replace the sample events / pickup spots with real ones for your campus
(Firestore console or the script). Staff-managed collections are write-protected from clients.

## 6. Build the app

```bash
cd nite && npm install
cp .env.example .env            # fill in
npx expo-doctor
npm run lint && npx tsc --noEmit

npm i -g eas-cli && eas login && eas init           # sets EAS_PROJECT_ID
eas env:create                                      # add every variable from .env.example
eas build --profile development --platform all      # dev client (maps/push need a real build)
eas build --profile production  --platform all
eas submit --platform all
```

Push notifications: run `eas credentials` to upload an FCM v1 service-account key (Android) and let EAS
manage the APNs key (iOS).

## 7. Local development

```bash
firebase emulators:start            # needs Java 21+
# in nite/.env:  EXPO_PUBLIC_EMULATOR_HOST=<your LAN IP>
cd nite && npx expo start --dev-client
```

## 8. Before you launch (not something code can do for you)

- [ ] Publish **Terms of Service** and **Privacy Policy** at the URLs in `.env` (required by both app stores;
      the app collects precise location, contacts' phone numbers, and user-generated content).
- [ ] Apple: privacy nutrition labels (location, contact info, user content); account-deletion is in-app (Settings).
- [ ] Set real `EXPO_PUBLIC_CAMPUS_POLICE_PHONE` / `ESCORT_PHONE`.
- [ ] Add a moderation owner for the `reports` collection (3 distinct reports auto-hide a post).
- [ ] Budget alerts on Google Cloud (Routes/Places are metered).
- [ ] Crash reporting (Sentry/Crashlytics) — `ErrorBoundary` has the hook.
- [ ] Test the safety flow end-to-end on a real phone with a real contact number (check-in expiry → SMS).
- [ ] Rideshare buttons deep-link to Uber/Lyft; nite does not show fares (no public fare API).

## Data model (Firestore)

| Path | Written by | Notes |
|---|---|---|
| `users/{uid}` (+ `private/push`, `contacts`, `venues`) | owner | saved venues for Plan |
| `events/{id}` (+ `lineReports/{uid}`) | hosts (Plan) / staff | `visibility` = `public` (listed on Find) or `invite`; `onLineReport` aggregates wait + fullness; `onEventCreated` caps a host at 15 upcoming; `onEventDeleted` cleans up |
| `rsvps/{eventId_userId}` | guest / `inviteGuest` | invites + replies; `onRsvpWritten` pushes the host |
| `pickupSpots` | staff | |
| `crashListings/{id}` (+ `private/details`) | host | exact address private until accepted |
| `crashRequests/{listingId_guestId}` | guest / host | `onCrashRequestUpdated` decrements spots + pushes |
| `ghostPosts` | users | 24 h TTL |
| `finderItems`, `finderClaims` | users | |
| `checkIns`, `trips` | owner | `checkInWatcher` alerts contacts; `tripStatus` serves the web tracker |
| `reports` | users | create-only |
| `emailCodes`, `rateLimits` | server only | |


## Sign-in, verification and 2FA (all free)

- **Email verification** uses Firebase's built-in link email (no mailer, works for any address).
- **Google**: enabled in Firebase Auth. Client ids go in `nite/.env` (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `GOOGLE_IOS_URL_SCHEME`). Android also needs your keystore SHA-1 added under Project settings → your Android app.
- **Discord**: create an app at discord.com/developers, add redirect `nite://auth/discord`, then set `EXPO_PUBLIC_DISCORD_CLIENT_ID`, `DISCORD_CLIENT_ID` (functions/.env) and the `DISCORD_CLIENT_SECRET` secret, and redeploy functions.
- **Apple**: needs a paid Apple Developer membership; the button currently just says it's unavailable.
- **2FA** is authenticator-app (TOTP) only, no SMS. It needs the one-time Identity Platform upgrade (Authentication → Sign-in method → Upgrade). Free up to 49,999 monthly users; irreversible.
