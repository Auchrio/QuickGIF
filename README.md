# QuickGIF

Static browser-based GIF editor built with plain HTML, CSS, and JavaScript. No build step or backend.

## Features

- Open, drop, or paste a GIF, PNG, WebP, or MP4 clip as the base media. Pasting a media URL (for example a Discord GIF link, MP4 link, Giphy page link, or Tenor page link) also works.
- Add text boxes with a white background. Text boxes can be moved, resized, rotated, and edited (text, font family, font weight, text color, background color). Text defaults to black and automatically uses the largest font size that fits the box. The text keeps a small font-scaled padding (2–8 px) from the box edge, and text boxes can be cropped down as small as 1 × 1 px so the box can hug the text.
- Text boxes have a **Size** slider (plus a px number field). It starts at the auto-fit maximum and follows the box while untouched; moving it fixes the font size, and double-clicking it returns to auto.
- Text boxes and overlay GIFs can each take a border with a custom color and width (0 hides it). Borders draw inside the overlay's bounds, so they never change its size or position.
- Text color, text box background, border color, and canvas background controls include an in-app color picker. Click the picker button, then click anywhere on the canvas to sample a color from the current scene.
- Add GIF, PNG, WebP, or MP4 overlays on top of the base by file, file drop, clipboard media, or media URL. Animated GIFs, animated WebP files, and MP4 clips play, loop, and keep their transparency. Overlays can be moved, resized, and rotated.
- Crop an overlay's own frames from the image inspector's **Crop** button, which opens a crop popup with a live preview of the overlay: drag the crop frame to move it, drag its handles to resize it, or use **Trim transparent edges**. **Apply** commits the crop (the remaining pixels stay in place and the overlay box shrinks to match), **Reset** selects the whole frame, and **Cancel**/`Esc` dismisses without changes.
- Crop the rendered GIF, base GIF included, with a movable viewport that is always available on the stage: drag the dot on any edge inward to crop or outward to add background-colored space, drag a corner dot to resize two edges at once (hold `Shift` to keep the aspect ratio), and drag empty canvas space to move the crop around. The parts of the image outside the crop border stay visible but are lightly dimmed (the empty stage around the image keeps its own colour), the part of the viewport that reaches past the canvas shows the canvas background color with overlays still drawn on top of it, and **Render** outputs the bordered area. A dot marks the centre of the viewport while you drag it, so it can be lined up with the snap guides. The crop has no size limit — the stage zooms out to fit whenever a drag ends, so the background can be extended as far as you like. **Desktop**, **Mobile**, and **Square** buttons under **Reset crop** snap the crop to 16:9, 9:16, or 1:1. The canvas background color defaults to white and is configurable, including a screen color picker.
- Trim the frames of the base GIF (and of GIF/WebP/MP4 overlays) to a start/end range with the frame bar next to the frame counter: drag its side handles inward to cut frames from the start or the end (arrow keys nudge a focused handle by one frame). The bar shows the base GIF's frames, and switches to an overlay's frames while that overlay is selected. Only the selected frames are played back and rendered, and the sidebar **Frames** fields stay in sync for exact values.
- Jump to a frame by clicking or dragging inside the highlighted range on the frame bar; the playhead marker moves and playback continues from that frame.
- Overlays snap to the base media edges plus the edges and centre lines of the output while moving and resizing — the output is the crop viewport when a crop is active, otherwise the base media itself. The crop viewport snaps to the canvas edges and centre lines while moving. While resizing the crop, its edges snap to the resize window's own borders and centre, plus the canvas borders that are still inside the window — base GIF edges outside the window and the base GIF centre are not snap points. Hold `Shift` to move or resize without snapping (on crop corners `Shift` keeps the aspect ratio instead). While snapping, guide lines draw the snapped axis — a vertical line, a horizontal line, or both when snapping to the centre in both directions.
- MP4 clips are decoded in the browser, treated as looping GIFs, and have their audio ignored.
- Play/pause the animated preview.
- Render the complete composition as an animated GIF and display it on screen so it can be copied or saved directly.
- Rename the GIF from the sidebar; the name is used for the document title, layer list, and saved filename.

## Run

Open `index.html` directly, or serve the repository root:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>.

On the start page, press `Ctrl+V` / `Cmd+V` to paste a GIF, PNG, MP4, or media link as the base.

## Controls

| Action | How |
| --- | --- |
| Open base media | **Open** / **Open file**, drop a file on the page, or `Ctrl+V` on the start page |
| Close project | **Close** in the header (returns to the start page) |
| Rename GIF | **GIF → Name** in the sidebar |
| Add text box | **Add text** |
| Edit text | Sidebar text field, or double-click the text box |
| Text size | **Size** slider or px field in the text inspector (defaults to the largest size that fits the box; double-click to return to auto) |
| Border | **Border color** and **Border width** in the text box or overlay GIF inspector (`0` hides the border) |
| Move overlay | Drag it, or use arrow keys (1px; `Shift` = 10px). Snaps to the canvas edges and centre lines; hold `Shift` while dragging to skip snapping |
| Resize overlay | Drag any of the eight handles (text boxes shrink to 1 × 1 px and the text re-fits edge to edge). Snaps to the canvas edges and centre lines; hold `Shift` while dragging to skip snapping |
| Rotate overlay | Drag the round rotate handle above the selection box (`Shift` snaps to 15°; double-click the handle to reset to 0°) |
| Crop or extend the output | Drag the dot on any edge inward to crop or outward to add background space. The area outside the crop border is greyed out and the render only includes the bordered area |
| Resize the crop from a corner | Drag a corner dot (`Shift` keeps the current aspect ratio). Crop edges snap to the crop window's borders and centre plus the canvas borders inside it; hold `Shift` on an edge dot to skip snapping |
| Crop aspect ratio | **Canvas → Desktop** (16:9), **Mobile** (9:16), or **Square** (1:1) |
| Move the crop | Drag empty canvas space while a crop is active (overlays keep their own move/resize handles) |
| Reset crop | **Canvas → Reset crop** snaps the crop back to the full canvas |
| Crop an overlay | Select the overlay, click **Crop** in the image inspector, drag the crop frame/handles in the popup (or use **Trim transparent edges**), then **Apply** (`Cancel` or `Esc` discards) |
| Trim frames | Drag the sides of the frame bar next to the frame counter (it follows the selected overlay), or set exact values in **GIF → Frames** / the overlay's **Frames** field |
| Jump to a frame | Click or drag inside the highlighted range on the frame bar (seeks the base GIF, or the selected overlay's frame) |
| Canvas background | **Canvas → Background** in the sidebar (default white) |
| Pick color from scene | Click the eyedropper button beside a color, then click the canvas (`Esc` cancels) |
| Render GIF | **Render** in the header; right-click or long-press the rendered GIF for **Copy GIF** / **Save GIF**, or drag it out |
| Add overlay | **Add GIF/PNG/WebP/MP4**, drop files on the editor, or paste media/link while a base is open |
| Paste media or media URL | `Ctrl+V` / `Cmd+V`: opens as the base on the start page, or adds as an overlay in an open project |
| Remove overlay | **Remove**, the layer trash button, or `Delete` / `Backspace` |
| Deselect | Click empty canvas, click the base layer, or press `Esc` |
| Play / pause | Button in the bottom bar |

Keyboard shortcuts are ignored while typing in an input or textarea.

## GIF output behavior

- **Render** outputs the crop viewport, which is the full canvas until you drag an edge mover. The crop can be smaller than the GIF or reach past the canvas, where it is filled with the background color.
- Base GIF frame delays are rounded to 10 ms; sub-20 ms delays are normalized to 100 ms to match browser playback.
- Animated overlays loop to fill the base timeline.
- If the base is still (or trimmed to a single frame) and an overlay is animated, the longest animated overlay supplies the output timeline.
- Frame range trims apply to both playback and render: only the chosen frames (with their delays) are included. Trimming an asset to a single frame treats it as a still image.
- The canvas background color fills the output, so the rendered result is opaque. Overlays keep their transparency over the background.
- Each frame is quantized to at most 256 colors; exact canvas background, text box, text, and border colors are preserved.
- **Render** encodes the complete GIF and shows it in a render preview dialog. Right-click or long-press the rendered GIF to **Copy GIF** (animated HTML image plus PNG fallback for rich targets) or **Save GIF** (downloads the `.gif`), or drag it out as a `.gif` file. Press `Esc` or **Close** to return to the editor.

## Deploy to GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Choose **Deploy from a branch**, select the default branch, and choose `/ (root)`.
4. Save.

All paths are relative and `.nojekyll` is included, so no build or workflow is needed.

GitHub Pages caches static JS/CSS for several hours. Asset links in `index.html` include a version query string; bump it when updating files so browsers fetch the new version instead of using the cached one. If a device still shows an old version immediately after a deploy, hard refresh (`Ctrl+F5`) to clear the old `app.js`.

## Files

```text
index.html                  Page markup
styles.css                  Dark UI styles
app.js                      Editor logic, GIF/PNG/WebP/MP4 decoding, GIF encoding, canvas compositing
vendor/gif-libs.min.js      Bundled GIF decoder/encoder libraries (global `GifLib`)
favicon.svg                 Site icon
THIRD_PARTY_NOTICES.md      Licenses for vendored libraries
.nojekyll                  Disables Jekyll processing on GitHub Pages
```

## Limits

- Inputs: GIF (`GIF87a`/`GIF89a`), PNG (first frame only for APNG), WebP (static or animated), and MP4 videos supported by the browser's video decoder.
- Animated WebP frames are extracted with the WebCodecs `ImageDecoder` API; animated WebP needs a Chromium-based browser that provides it. Static WebP works wherever the browser can display WebP.
- The crop viewport is capped at 4096 px per side (minimum 16 px) and can reach a small margin past each canvas edge.
- MP4 clips are sampled at up to 15 fps, capped at 180 frames, and scaled to at most 480 px on the longest side. Longer clips still loop over their full duration at a lower effective frame rate. Audio is ignored.
- Pasted links must be reachable from the browser and allow cross-origin (CORS) fetching. Discord media links, Giphy page links, and Tenor page links work (Giphy and Tenor pages are resolved to their direct CORS-enabled GIF media without fetching the HTML page). Discord CDN `.gif` links are requested with `format=gif` so Discord returns the GIF instead of its WebP variant.
- When a link blocks direct cross-origin requests, the app automatically retries the link through public CORS proxies. This sends the pasted URL to those third-party proxy services. You can replace the proxy list in `CORS_PROXY_BUILDERS` in `app.js` with your own proxy if you prefer.
- A browser's native right-click **Copy image** only copies the first frame of an animated GIF. Use the render preview's **Copy GIF** for rich/HTML targets or **Save GIF** for apps that require a bitmap or `.gif` file.
- GIFs over 8 MB are copied as the first-frame PNG; use **Save GIF** for the full animation.
- Public CORS proxies can be slow, rate-limited, or unavailable. The app tries several in order and reports an error if all fail.
- Large GIFs are limited by browser canvas memory and processing time.
- Editor state is not saved across reloads.

## Vendored libraries

- [gifuct-js](https://github.com/matt-way/gifuct-js) (MIT) — GIF parsing and LZW decompression
- [js-binary-schema-parser](https://github.com/matt-way/jsBinarySchemaParser) (MIT) — binary parsing used by gifuct-js
- [gifenc](https://github.com/mattdesl/gifenc) (MIT) — color quantization and GIF encoding

See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for license texts.
