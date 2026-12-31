# QuickGIF

Static browser-based GIF editor built with plain HTML, CSS, and JavaScript. No build step or backend.

## Features

- Open, paste, or drop a GIF or PNG as the base image.
- Add text boxes with a white background. Text boxes can be moved, resized, and edited (text, text color, background color, font size).
- Add GIF or PNG overlays on top of the base. Animated GIF overlays play, loop, and keep their transparency. Overlays can be moved and resized.
- Play/pause the animated preview.
- Export the composition as an animated GIF.

## Run

Open `index.html` directly, or serve the repository root:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>.

On the start page, press `Ctrl+V` / `Cmd+V` to paste a GIF or PNG as the base image.

## Controls

| Action | How |
| --- | --- |
| Open base image | **Open** / **Open file**, drop a file on the page, or `Ctrl+V` on the start page |
| Close project | **Close** in the header (returns to the start page) |
| Add text box | **Add text** |
| Edit text | Sidebar text field, or double-click the text box |
| Move overlay | Drag it, or use arrow keys (1px; `Shift` = 10px) |
| Resize overlay | Drag any of the eight handles |
| Add overlay | **Add GIF/PNG**, drop files on the editor, or paste while a base is open |
| Remove overlay | **Remove**, the layer trash button, or `Delete` / `Backspace` |
| Deselect | Click empty canvas, click the base layer, or press `Esc` |
| Play / pause | Button in the bottom bar |

Keyboard shortcuts are ignored while typing in an input or textarea.

## Export behavior

- Output keeps the base image dimensions.
- Base GIF frame delays are rounded to 10 ms; sub-20 ms delays are normalized to 100 ms to match browser playback.
- Animated overlays loop to fill the base timeline.
- If the base is still and an overlay is animated, the longest animated overlay supplies the export timeline.
- Output transparency is 1-bit (GIF limit).
- Each frame is quantized to at most 256 colors; exact text box and text colors are preserved.

## Deploy to GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Choose **Deploy from a branch**, select the default branch, and choose `/ (root)`.
4. Save.

All paths are relative and `.nojekyll` is included, so no build or workflow is needed.

## Files

```text
index.html                  Page markup
styles.css                  Dark UI styles
app.js                      Editor logic, GIF decoding/encoding, canvas compositing
vendor/gif-libs.min.js      Bundled GIF decoder/encoder libraries (global `GifLib`)
favicon.svg                 Site icon
THIRD_PARTY_NOTICES.md      Licenses for vendored libraries
.nojekyll                  Disables Jekyll processing on GitHub Pages
```

## Limits

- Inputs: GIF (`GIF87a`/`GIF89a`) and PNG (first frame only for APNG).
- Large GIFs are limited by browser canvas memory and processing time.
- Editor state is not saved across reloads.

## Vendored libraries

- [gifuct-js](https://github.com/matt-way/gifuct-js) (MIT) — GIF parsing and LZW decompression
- [js-binary-schema-parser](https://github.com/matt-way/jsBinarySchemaParser) (MIT) — binary parsing used by gifuct-js
- [gifenc](https://github.com/mattdesl/gifenc) (MIT) — color quantization and GIF encoding

See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for license texts.
