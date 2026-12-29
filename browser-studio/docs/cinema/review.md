# Direct and recover a Cinema shot

Create a project and add a shot. Open **Block in 3D**. Use the floor plan to add stand-ins or props, change the selected person's pose and adjust placement or scale. Choose a move preset, tune the Start and End cameras, then scrub or play the move. The camera view uses simple 3D geometry for blocking. The path moves the camera while the figures hold their chosen poses.

* **Save PNG** downloads the current camera view.
* **Save the move** downloads a silent MP4 on supported browsers.
* **Use as shot picture** keeps a still guide with the camera setup. A finished picture already assigned to the shot stays intact.
* **Use motion take** renders the camera path to a clip in the current shot.

**Takes** lets you switch between saved versions. Recorded media takes also keep the blocking, including prop positions and the camera path. To recover a removed project, open **Cinema Trash** on Cinema's home screen and choose **Restore**. Permanent deletion removes files used only by that film. Other projects, Library and Trash retain their referenced media. Save **Project with all files** before clearing browser data or changing devices.

## Verification

Run `npm run check`, `STUDIO_SCREEN_DIR=docs/cinema node scripts/check-cinema.mjs`, `node scripts/check-library.mjs` and `node scripts/check-project-files.mjs`.

Chrome at [1440 × 900](cinema-1440.json) and [390 × 844 with touch emulation](cinema-390.json) staged two posed figures and a car, undid a prop deletion, moved the camera, changed the lens from 35 to 42 mm and previewed the move. It cancelled a render, retried, downloaded a [PNG](arrival.png) and [movie](arrival.mp4), kept a guide and reloaded. An intentionally failed PNG capture left the previous guide intact. A new motion take succeeded. The test switched takes, exported the film, removed it, reloaded, cancelled permanent deletion and restored. The guide, MP4 and both saved takes matched the original project.

The silent H.264 file contains 72 frames at 1280 × 720 over three seconds. Comparing decoded endpoints to the stage preview gave maximum differences of 0.46 and 0.56 in per-channel mean intensity on a 0–255 scale. This is a local 3D render. The video-model workflow has a separate check.

The storage tests exercise the database upgrade, stale saves from a different tab, fixed take references and permanent removal with shared files. See the [blocking controls](stage-390.jpg), [recoverable error](recovery-390.jpg), [saved versions](takes-1440.jpg) and [Trash](trash-390.jpg).
