# FBX Viewer

A free, lightweight viewer for **FBX, GLB, glTF and OBJ** files, by **Balarezo Studio**.
Open a model, its animations, or animation-only files, browse the skeleton, and rotate or move any bone with a gizmo.

![FBX Viewer](docs/screenshot.png)

## Features
- Open or drag & drop FBX / GLB / glTF / OBJ — model, animations or both (animation-only files show the skeleton).
- Bone hierarchy with search; select a bone to **rotate or move** it (local / world gizmo). Edits stay on top of the playing animation. Nothing is written to your files.
- **Unreal Engine style navigation**: RMB + WASD/QE to fly, LMB to move/turn, MMB to pan, Alt + mouse to orbit, **F** to focus.
- Axis gizmo in the corner (X red, Y green, Z blue, Z up like Unreal).
- Timeline, play / pause, speed, frame stepping. Light and dark themes.
- ~4 MB single executable on Windows (uses the system WebView2).

## Download
Get the latest version from [Releases](https://github.com/DABS24/fbx-viewer/releases/latest).

Windows builds are code-signed: free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org) (see [CODE_SIGNING.md](CODE_SIGNING.md)).
- **Windows**: `FBXViewer.exe` — run it, no install needed.
- **macOS**: `FBXViewer-macOS.zip` — unzip, move to Applications. First launch: System Settings → Privacy & Security → *Open Anyway*.

## Build
Releases are built by GitHub Actions from this repository (`.github/workflows/release.yml`). To build locally:

    npm i -g @neutralinojs/neu
    ./build.sh

## Code signing & privacy
Free code signing provided by SignPath.io, certificate by SignPath Foundation — see [CODE_SIGNING.md](CODE_SIGNING.md).
FBX Viewer works fully offline and never sends your files or any data anywhere.

## License
MIT — see [LICENSE](LICENSE). Third-party components: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
