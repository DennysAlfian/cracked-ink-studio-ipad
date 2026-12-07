# Cracked Ink Studio — iPad Edition V1.0

Foundation PWA built from scratch for iPadOS 26, landscape, dark industrial interface, advanced workflow.

## Included in Foundation V1.0
- Responsive landscape-first workspace with independent scrolling control deck.
- Artwork import for PNG, JPG, and WEBP.
- Preview on a transparency checkerboard.
- Original pixel dimensions retained for export.
- PNG export at original dimensions.
- Service Worker and Web App Manifest foundation for installable/offline PWA.
- No paid API and no remote image processing.

## Important current scope
This is the application foundation, not the completed cracked-ink engine. Grunge controls, texture library, background removal, mask painting, and true-alpha erosion are shown as planned modules and will be implemented in subsequent milestones. The current PNG export reproduces the source artwork unchanged.

## Run locally
For testing, serve this folder over `localhost` using any static development server. Service workers do not work from `file://`.

## Install on iPad
1. Publish the folder to an HTTPS host.
2. Open the HTTPS URL in Safari on iPad.
3. Use Share → Add to Home Screen.
4. Enable Open as Web App if offered, then Add.
5. Open once while online so the Service Worker can cache the app shell.

## Notes
- PWA installation requires HTTPS (localhost is accepted for local development).
- This project uses local browser capabilities only. It does not upload artwork to a server.
- Browser storage can be cleared by the user or reclaimed by the operating system; future texture/preset data should be exportable for backup.
