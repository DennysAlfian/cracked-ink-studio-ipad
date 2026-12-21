# Cracked Ink Studio V1.5.5

Offline Chrome extension for grunge texture processing and transparent ink removal.

## V1.5.5 updates
- Added Photoshop-style artwork selection with an eight-handle transform box (four corners and four edge handles).
- Click the artwork in the result artboard to select it. Drag inside the selection to move; drag a corner to resize proportionally; drag an edge handle to adjust width or height independently.
- The transform box and artwork remain clipped inside the artboard. Oversized artwork can be cropped by the artboard without spilling into the workspace.
- Artwork Scale remains an independent slider. Manual transform does not replace or disable it.
- Workspace zoom remains separate and zooms the artboard and its contents together. Dragging empty workspace pans the view.
- Export applies manual scale and position as well as the Artwork Scale slider.
- Moved Canvas Size presets and Custom Width × Height controls into the workspace toolbar beside the zoom controls.
- Added workspace tools for Move, Transform, and Eraser Brush. The eraser brush size can be adjusted directly in the toolbar with a slider or numeric pixel field (1–500 px).
- Added unified Undo / Redo buttons and keyboard shortcuts: Ctrl+Z to undo and Ctrl+Y to redo. Shift+Ctrl+Z also redoes.
- Undo/Redo history covers precision eraser strokes and manual artwork transform operations. Loading a new artwork clears the previous edit history.
- Removed the separate Precision Eraser control section from the sidebar; the brush controls now live in the workspace toolbar.

## Existing V1.5.2 features retained
- Canvas presets: Portrait 3000 × 3500, Large portrait 5000 × 5500, Square 3000 × 3000, and Custom.
- Artboard color and Show Background controls. JPG export uses the selected artboard color; PNG preserves transparency.
- Contain and Stretch artwork fit modes.
- AI Super Resolution interface and server dependency remain removed. Offline browser resampling is used.

## Install / update
1. Extract this ZIP.
2. Open `chrome://extensions` in Chrome.
3. Enable Developer mode.
4. Click **Load unpacked** and select the `Chrome_Extension` folder.
5. If the previous version is loaded from the same folder, click **Reload** after replacing the files.

## Canvas output
- Portrait: 3000 × 3500 px
- Large portrait: 5000 × 5500 px
- Square: 3000 × 3000 px
- Custom: 500–6000 px per side, with a 36-megapixel export limit

## Notes
- Contain keeps the artwork ratio. Stretch intentionally changes its proportions.
- Artwork Scale and manual transform are both applied to the exported result.
- Enlarging with browser resampling increases pixel dimensions but does not create AI-generated detail.
- PNG supports transparency. JPG always uses a solid background.


## V1.5.5 — Adaptive Workspace UI

- Added Full / Minimal workspace toolbar modes.
- Added Full / Compact / Hidden sidebar modes.
- Added horizontal and vertical workspace navigation sliders mapped to the existing pan offsets.
- Saved toolbar and sidebar layout preferences locally in the browser.
- Kept the existing grunge processing engine, texture database, artwork transform, eraser, edit history, and export pipeline intact.
