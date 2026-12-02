#!/usr/bin/env bash
# Build FBX Viewer for Windows (dist/FBXViewer.exe) and macOS (dist/FBXViewer-macOS.zip).
set -euo pipefail
cd "$(dirname "$0")"
command -v neu >/dev/null || npm i -g @neutralinojs/neu
rm -rf .shell dist && mkdir -p dist
neu create .shell >/dev/null
rm -rf .shell/resources && cp -r app .shell/resources && cp neutralino.config.json .shell/
(cd .shell && neu build --embed-resources)
# Windows: stamp Balarezo Studio icon + version info
(cd tools && npm ci --silent 2>/dev/null || npm i --silent) && node tools/seticon.mjs .shell/dist/FBXViewer/FBXViewer-win_x64.exe icon.ico dist/FBXViewer.exe
# macOS: universal .app bundle
APP=dist/mac/FBXViewer.app/Contents
mkdir -p "$APP/MacOS" "$APP/Resources"
cp .shell/dist/FBXViewer/FBXViewer-mac_universal "$APP/MacOS/FBXViewer" && chmod +x "$APP/MacOS/FBXViewer"
cp macos/Info.plist "$APP/" && cp macos/AppIcon.icns "$APP/Resources/"
(cd dist/mac && zip -qry ../FBXViewer-macOS.zip FBXViewer.app) && rm -rf dist/mac
echo "Built: dist/FBXViewer.exe, dist/FBXViewer-macOS.zip"
