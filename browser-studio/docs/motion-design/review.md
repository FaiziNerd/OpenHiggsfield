# Motion Design

Open `#/motion-design`. Choose a template or edit the sample directly. The title card accepts up to six lines. Enter each chart category and its nonnegative value on a separate line, separated by a comma. A logo reveal uses an uploaded picture or the initial of the title.

- **Add scene** appends a fresh scene. Change the duration, move scenes earlier or later and duplicate them to try variations. Applying a template replaces the selected scene and retains its duration.
- **Layers** controls the stacking order, visibility, position, size, opacity and time range of each element. The start and end percentages refer to the selected scene. Add text layers for annotations.
- **Curve** sets the entrance timing for the scene. Choose one of four presets or change the two control points of the cubic Bézier curve. Move one frame at a time to inspect the transition between scenes.
- **Versions** saves independent copies of the scenes, including logo files. Opening a copy replaces the current draft. Save any draft you want to keep first. All copies stay in the current browser profile. Clearing site data removes them.
- **Save frame** exports the current preview as PNG. **Render video** creates a silent movie. The long side is 1280 pixels. Choose 24, 30 or 60 fps. Both actions download the result and add it to Library.

## Production check

From `browser-studio`, run `npm run check` and `node scripts/check-motion-design.mjs`. Set `STUDIO_SCREEN_DIR=docs/motion-design` on the second command to replace the screenshots, measurements and [example movie](route-study.mp4).

The Chrome check edits three scenes at both [1440](motion-1440.json) and [390](motion-390.json) pixels wide. It corrects invalid chart data, edits layer visibility and geometry, changes the curve, uploads a local image and creates two versions. It reloads the page, reopens the first version and compares all 921,600 decoded PNG pixels against the original preview. It cancels one render and retries, checks presentation times for all 180 frames and compares the mean color channels of ten decoded frames against the preview, including both sides of each cut. The Library download must be byte-identical to the original MP4.

This check covers Chrome with WebCodecs. The real-time recording fallback on older browsers may have different timings. The editor uses [bezier-easing](https://github.com/gre/bezier-easing) for the curve, [idb-keyval](https://github.com/jakearchibald/idb-keyval) for version storage and the existing [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) writer. [MP4Box.js](https://github.com/gpac/mp4box.js) reads the movie in the check.
