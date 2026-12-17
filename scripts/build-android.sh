#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WEB="$ROOT/web"
cd "$WEB"
command -v node >/dev/null || { echo 'Node.js 20+ is required.' >&2; exit 1; }
command -v npm >/dev/null || { echo 'npm is required.' >&2; exit 1; }
read -r -p 'Deployed HTTPS dashboard URL (example: https://wa.example.com/cloud.html): ' CLOUD_URL
[[ "$CLOUD_URL" == https://* ]] || { echo 'An HTTPS URL is required for cloud mode.' >&2; exit 1; }
node -e "const fs=require('fs'); const p='capacitor.config.json'; const c=JSON.parse(fs.readFileSync(p,'utf8')); c.server={url:process.argv[1],androidScheme:'https',cleartext:false}; fs.writeFileSync(p,JSON.stringify(c,null,2)+'\\n');" "$CLOUD_URL"
npm install
if [[ ! -d android ]]; then npx cap add android; fi
npx cap sync android
npx cap open android || echo 'Open web/android in Android Studio manually.'
echo 'Project prepared. Build APK from Android Studio: Build > Build Bundle(s) / APK(s) > Build APK(s).'
