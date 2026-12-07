# Cracked Ink Studio — iPad Edition V1.1

Local-first PWA for native-resolution distressed artwork processing.

## Implemented in V1.1
- PNG/JPG/WEBP artwork import and native-resolution PNG export.
- Procedural multi-scale organic erosion and branching crack mask with deterministic seed.
- Actual alpha removal (not a texture overlay).
- Independent X/Y mask offset and rotation.
- Paired sliders and numeric inputs.
- Local custom texture library using IndexedDB (per-device browser storage).
- Color-sampled background removal with tolerance and edge softness.
- Protect brush to preserve selected artwork details.
- Worker-based image processing to keep the interface responsive.
- Service worker cache version updated for the new engine.

## Run / deploy
Serve over HTTPS or localhost. GitHub Pages works for this static project. On iPad, open the HTTPS site in Safari and use Share → Add to Home Screen.

## Important notes
- All image processing is local; artwork is not uploaded.
- Texture references are stored in this browser/device only. Clearing website data may remove them.
- Large source images require substantial iPad memory. If processing fails, try a smaller image.
- Background removal is color-distance based, not AI subject segmentation. Protect brush is intended to preserve details.
- Test on a duplicate of important artwork before relying on a result.
