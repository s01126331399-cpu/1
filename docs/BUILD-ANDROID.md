# Android build (Windows / macOS / Linux)
Requirements: Node.js 20+ (22 recommended), Android Studio, Android SDK, Java 17, and an HTTPS API deployment.
1. `cd web`
2. `npm install`
3. `npx cap add android` (first time; generates native project)
4. Configure `capacitor.config.json` with the deployed HTTPS site URL for cloud mode.
5. `npx cap sync android`
6. `npx cap open android`
7. Android Studio: Build > Build Bundle(s) / APK(s) > Build APK(s).
8. For release, create a keystore and use Generate Signed Bundle/APK. Store signing credentials securely.
This package has the wrapper/configuration, not a prebuilt or signed APK. A deployed server and Meta credentials are required for live campaigns.
