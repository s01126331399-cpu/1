$ErrorActionPreference = 'Stop'
$WebDir = Join-Path $PSScriptRoot '..\web'
$WebDir = [System.IO.Path]::GetFullPath($WebDir)
Set-Location $WebDir

Write-Host 'Smart WA Campaigns - Android preparation' -ForegroundColor Cyan
Write-Host 'This creates/synchronizes the Android Studio project; APK signing is completed in Android Studio.'
$CloudUrl = Read-Host 'Enter the deployed HTTPS dashboard URL (example: https://wa.example.com/cloud.html)'
if (-not ($CloudUrl -match '^https://')) { throw 'An HTTPS URL is required for cloud mode.' }

$configPath = Join-Path $WebDir 'capacitor.config.json'
$config = Get-Content $configPath -Raw | ConvertFrom-Json
$config.server = @{ url = $CloudUrl; androidScheme = 'https'; cleartext = $false }
$config | ConvertTo-Json -Depth 10 | Set-Content -Path $configPath -Encoding UTF8

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 20+ is required.' }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw 'npm is required.' }

npm install
if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
if (-not (Test-Path (Join-Path $WebDir 'android'))) {
  npx cap add android
  if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android project creation failed.' }
}
npx cap sync android
if ($LASTEXITCODE -ne 0) { throw 'Capacitor sync failed.' }
npx cap open android
if ($LASTEXITCODE -ne 0) { Write-Warning 'Could not auto-open Android Studio. Open web/android manually.' }
Write-Host 'Android project prepared. In Android Studio use Build > Build Bundle(s) / APK(s) > Build APK(s).' -ForegroundColor Green
