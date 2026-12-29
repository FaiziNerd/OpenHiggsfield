# Comic Studio

Open **Studios → Comic Studio** or `#/mangaka-intro`. Drafts, uploaded artwork and chapter plans stay in this browser. Clearing site data removes the draft. Export before moving to another device.

1. Title the book, pick a reading order and plan each chapter. Add, move or remove chapters and pages. Right-to-left reading places the first panel of each row on the right while preserving artwork and lettering.
2. Select a numbered panel. Choose a picture from Library or upload your own. A short background cue such as “tunnel” or “street” selects a built-in 3D scene. Adjust the crop with zoom, pan and tilt.
3. **Dialogue** lets you add a caption, a character name and a speech balloon. Move the balloon horizontally or vertically. If a line is too long for its panel, shorten it or give the panel more space.
4. **Page layout** offers a wide opening panel, a two-column grid and a vertical stack. Use up to six panels per page. The numbers on the editing surface show reading order and disappear in the export.

| Export | Contents |
| --- | --- |
| Page PNG | The current 1200 × 1680 page. The editor also saves it in Library. |
| PDF | A page-by-page book with lossless artwork and embedded lettering. Text is rasterized. |
| CBZ | Numbered PNGs for all chapters and a ComicInfo.xml entry with title, page count and reading direction. |
| Webtoon | A single 800-pixel-wide scrolling image in reading order. Long stories split between panels into numbered PNG files inside a ZIP. |

## Production check

From `browser-studio`, run `npm run check` and `node scripts/check-comic.mjs`. Set `STUDIO_SCREEN_DIR=docs/comic` on the second command to replace the [sample page](page.png), screenshots and measurements.

The [desktop](exports-1440.json) and [phone](exports-390.json) checks import three licensed project stills, reverse the reading direction, move panels, recover from an oversized balloon and verify the preview survives reload. They cancel a PDF export before retrying. They compare all 2,016,000 RGB pixels per PDF page with its matching image in the CBZ, verify the archive metadata and inspect the first three panels of the 800 × 8820 webtoon in story order.

[Konva](https://github.com/konvajs/konva) draws the clipped images, captions and balloons. [pdf-lib](https://github.com/Hopding/pdf-lib) embeds the pages and [fflate](https://github.com/101arrowz/fflate) writes the archives. The shipped notices include both the MIT and Zlib portions of [pako](https://github.com/nodeca/pako).
