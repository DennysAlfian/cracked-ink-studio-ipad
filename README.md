# Cracked Ink Studio — iPad Edition V1.6

A local-first, landscape-oriented PWA for creating distressed artwork with true alpha transparency.

## Current features
- Import PNG, JPG and WEBP artwork.
- Side-by-side Before (source) and After (live preview) canvases.
- Debounced live preview rendered in a Web Worker at reduced preview resolution.
- Full-resolution rendering on Apply Grunge and when exporting after edits.
- Procedural multi-scale erosion, branching crack paths, and deterministic micro-wear.
- Actual alpha removal rather than a texture overlay.
- Separate Grunge Removal Strength control to scale the final alpha-removal intensity.
- Up to eight sequential grunge layers, each with its own engine and transform settings.
- Session Undo/Redo for parameter changes (up to 40 states; does not snapshot brush strokes or texture assets).
- Session Undo/Redo for parameter changes (up to 40 states).
- Browser-local preset save/load/delete for the current effect parameter set (presets do not currently package the full layer stack).
- Independent X/Y mask offsets and rotation.
- Paired sliders and numeric controls.
- Custom texture references saved in IndexedDB on this device/browser.
- V1.5.5-style non-repeating texture reference mapping with configurable scale, threshold, contrast, and light/dark removal polarity.
- Color-sampled background removal with tolerance and edge softness.
- Protect brush for preserving selected artwork details.
- Native-dimension PNG export.
- Service-worker offline app shell.

## Deploy
Serve over HTTPS or localhost. GitHub Pages supports this static project. On iPad, open the HTTPS URL in Safari and choose Share → Add to Home Screen.

## Verification notes
- JavaScript and worker source parse checks passed after the V1.5 changes.
- UI element references were checked against the HTML IDs.
- Actual image rendering, IndexedDB behavior, PNG download, offline launch, and touch interaction still require browser testing; Safari on iPad has not been device-verified.

## Processing notes
- Source artwork is not uploaded; processing runs locally.
- Before always shows the unchanged source. After shows the most recent live preview.
- Live preview is reduced-resolution for responsiveness. Apply Grunge or Export PNG triggers full-resolution processing.
- Texture references are stored per browser/device. Clearing site data can remove them.
- Background removal is color-distance based, not AI subject segmentation.
- Very large images require substantial device memory. Test with copies of important artwork.


## V1.6 migration notes
- Ported the V1.5.5 texture-reference sampling behavior into the iPad worker: a single mapped texture field (not tiled), scale control, contrast, threshold, and polarity.
- These controls apply to user-imported textures in the iPad Texture Library. The bundled V1.5.5 texture image files are not yet included in this commit; import the desired JPG/PNG texture through Texture Library.
- Chrome-only background service worker and Windows/Python local AI launcher are not part of the iPad PWA runtime.
