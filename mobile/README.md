# GymPilot Mobile

Expo and React Native application for GymPilot gym owners and managers.

## Run locally

```powershell
npm install
npx expo start --clear
```

Start the backend first. The app opens with an animated splash, then Welcome, Sign in, or Create account. Sign in supports remember-session and password visibility; registration separates owner and manager roles. Refresh tokens are stored in SecureStore on iOS/Android; the web build keeps them in memory only.
Create a new owner account with name, email, password, and mobile number; seeded demo users do not have passwords. After sign-in, the Home screen shows live business and operations metrics and a notification to complete the gym name and address. Owners can manage their account and gym details from Profile, create branches, approve manager requests, add and search members, assign membership plans, record initial and outstanding payments, create and archive plans, view monthly/yearly reports, manage trainer profiles and member assignments, record attendance and expenses, and prepare consent-based WhatsApp renewal reminders. Search, reports, and operations are available from Home quick actions. Active managers get the same operations tools scoped to their assigned branch. WhatsApp reminders open a prefilled message for staff review and are not sent automatically.

The owner Home dashboard still shows labeled sample metrics; branch records and manager approvals use the API. Android Google sign-in uses the native Google account picker and sends an ID token to the backend for verification. Facebook and X use authorization-code flow. New social users select a role and complete the same owner/manager setup fields. Password recovery needs SMTP settings configured on the backend.

## Social provider setup

1. For Android, use the existing Android OAuth client registered for package `com.gympilot.app` and the SHA-1 fingerprints for every build signing key (development, EAS, and Play App Signing where applicable). Native Google sign-in does not use a redirect URI.
2. Set the existing Google Web client ID as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `mobile/.env` and as the only required audience in `GOOGLE_CLIENT_IDS` in `backend/.env`. The Web client ID is needed for the backend-verifiable ID token; no Google client secret is needed for this native flow.
3. If enabling iOS, configure an iOS OAuth client and set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. The Expo config plugin derives the iOS URL scheme from that ID.
4. Facebook and X continue to use authorization-code flow. Keep their client IDs, exact callback allow-lists, and any provider secrets configured as documented; never put secrets in the mobile app.
5. Rebuild and install the GymPilot development client after adding the native sign-in module:

   ```powershell
   eas build --profile development --platform android
   ```

   Expo Go cannot load this native module. You can also use `npx expo run:android` for a local development build. Changing native dependencies or OAuth app-signing configuration requires rebuilding the client.

X does not return a user email in the profile response, so the profile-completion screen asks the user to enter a contact email. Facebook may also omit an email; that field is then collected during completion.

## API URL

In Expo development, the app uses the Metro host address to reach the backend on the same computer/network; this supports a physical Android phone as well as an emulator. A physical phone and computer must be on the same Wi-Fi, and Windows Firewall must allow Node.js on the private network. If auto-detection is unavailable, copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to your computer's LAN IP, e.g. `http://192.168.1.25:3000/api/v1`. Restart Expo after changing `.env`. Requests time out with an on-screen network error instead of loading indefinitely.

## Checks

```powershell
npm run lint
npx tsc --noEmit
```
