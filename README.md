# Threadline

Threadline is a tailor shop order book. The npm monorepo contains the Expo admin app and the Express API. A separate customer app is planned for `apps/customer`.

Start with the [project handoff](docs/current-state.md) for the full setup, implemented workflows, architecture, Figma links, and remaining work. Use the [API guide](apps/api/README.md) for environment variables and request examples.

## Run the app

Use Node.js 24 and npm. From the repository root, run:

```bash
npm ci
npm start
```

The app uses Expo SDK 58 and Expo Router. Use `npm run web` to open the web version. For device or simulator testing, use a client or development build that supports SDK 58.

## Test customer push notifications on Android Emulator

Run the native customer app in an Android virtual device with Google Play services, such as a Google Play or Google APIs system image. Open the app, allow notifications when prompted, and sign in with a test customer account to register its Firebase Cloud Messaging token. Update an order for that customer in the test shop and confirm the notification arrives on the emulator.

Android order updates use `apps/customer/assets/tone/notification.wav`, bundled as `apps/customer/android/app/src/main/res/raw/order_notification.wav`. Keep the two files in sync when changing the tone and rebuild the native app. Android retains the sound assigned to existing channels, so the app uses a new Order Updates channel for the custom tone. Sound and mute settings for that channel are available in Android's app notification settings.

The iOS app bundles the same source WAV through the SunriseTailors target's Copy Bundle Resources phase. Rebuild the iOS app after changing the WAV. On a signed-in iPhone, allow notification sounds and send a test order update to check playback. The custom sound plays when the existing FCM handler presents the order notification through Notifee.

The customer app's Expo config sets dynamic iOS framework linkage through `expo-build-properties` for React Native Firebase's Swift Package Manager integration. Prebuild writes the setting to `ios/Podfile.properties.json` and the local notification sound plugin restores the WAV's Xcode resource entry.

Before running iOS prebuild, download `GoogleService-Info.plist` for the Firebase iOS app with bundle ID `com.sunrisetailors.customer` and place it in `apps/customer/`. Expo copies it into the native target during prebuild. Keep the source plist outside the generated `ios/` directory.

## Test customer push notifications on iOS

For end-to-end delivery, use a signed customer build on an iPhone. Enable Push Notifications for `com.sunrisetailors.customer` in the Apple developer account and configure its APNs key in the Firebase project used by the API. The checked-in entitlement uses the development environment. Verify that distribution signing uses the production entitlement. Set `FIREBASE_SERVICE_ACCOUNT_JSON` or `FIREBASE_SERVICE_ACCOUNT_PATH` in the API. Sign in, allow notifications, then update an order for that test customer. Check foreground and background delivery. iOS can defer silent background pushes and may suppress them after the app is force-quit.

The installed React Native Firebase SDK skips live APNs registration on Apple Silicon simulators. To test iOS alert presentation locally, launch the rebuilt app and allow notifications, then background the app and run:

```sh
printf '%s\n' '{"aps":{"alert":{"title":"Sunrise Tailors","body":"Your test order is ready."},"sound":"default"}}' |
  xcrun simctl push booted com.sunrisetailors.customer -
```

This local alert checks iOS presentation and permission. Use the signed iPhone flow to verify FCM delivery and the app’s Notifee order rendering.

## Run the API

Configure MongoDB and provision your first admin using the [API setup guide](apps/api/README.md). Then run `npm run api:dev` for watch mode or `npm run api:build` followed by `npm run api:start` for a compiled run. The local Scalar reference is at [127.0.0.1:4000/docs](http://127.0.0.1:4000/docs).

Run `npm start` in a second terminal and sign in as the provisioned admin. For iOS Simulator and local web, the app defaults to `http://127.0.0.1:4000`. For Android Emulator, it uses `http://10.0.2.2:4000`. Set `EXPO_PUBLIC_API_URL` in `apps/admin/.env` to override the public API origin, then reload the app. A physical device needs a reachable LAN address or an HTTPS deployment. For LAN development, bind the API to `0.0.0.0` on a trusted network. For web, add the frontend's exact origin to the API's `WEB_ORIGINS`.

## Workspace

| Path | Purpose |
| --- | --- |
| `apps/admin` | Expo admin app with first-launch onboarding, the sign-in UI, and language settings |
| `apps/admin/src/app` | Expo Router routes |
| `apps/admin/src/features` | Onboarding, validation, and language preference logic |
| `apps/api` | Express API with MongoDB, Mongoose, session authentication, and OpenAPI documentation |
| `apps/customer` | Future Expo customer app |
| `packages/*` | Shared packages when needed |

## Language support

English and हिन्दी are available during onboarding, at sign-in, and under Settings. The app uses Hindi by default when the device runtime reports a Hindi locale. Other locales default to English. Your choice and onboarding completion are saved on the device. Customer names, addresses, and notes stay in the language entered by the user.

Sign in as an admin to use the live overview, search and add customers, and create and update orders. Client accounts see their own orders. **Continue as guest** opens the existing read-only sample overview offline. Sign-in survives a reload in the same browser tab and uses Expo SecureStore on iOS and Android. Signing out or reaching the session expiration clears the saved session.

The admin app shares one Axios client in `apps/admin/src/api`. Auth, customers, orders, and overview each have their own API module. TanStack Query handles server data, retries, refreshes, and cache invalidation. Separate Zustand stores hold the auth session, language and onboarding preferences, and customer and order filters. Signing out clears the previous account’s cached queries and list filters.

The app icon, Android adaptive icon, web favicon, and native splash are configured in `apps/admin/app.json`. Rebuild the native app to see updated launcher and launch-screen artwork. The original Figma onboarding photos are bundled locally in `apps/admin/assets/onboarding`.

## Verification

```bash
npm test
npm run typecheck
```

See the [project brief](docs/project-brief.md) for design intent and acceptance checks.
