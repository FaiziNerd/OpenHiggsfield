# Keep a reference edit's timing

Open **Video → Match cuts** (`#/katana`) and add a reference clip. You can supply up to five pictures. **Find cuts** locates abrupt changes in colour and brightness. Smaller thresholds catch subtler changes. **Equal lengths** divides the film evenly. The tool shows up to twelve segments. Rebuilding replaces manual adjustments and applies the supplied pictures in order.

Click a segment's time to review that point in the reference. Move its cut slider, join the next segment or split at the playhead. Each segment needs at least a quarter second. Keep the reference picture, use a still or pick a camera move. **Prepare remaining moves** renders one at a time. Stop or retry an individual failure without discarding the finished segments.

Leave **Keep reference sound** on to put the original sound on a separate track. Open in Editing Room to listen, edit and export. This saves the timeline locally. When using the reference clip in the final edit, its original video remains in the editable project. Only share source files you have permission to distribute.

## Limits and implementation

* The detection score is adapted from [PySceneDetect](https://github.com/Breakthrough/PySceneDetect/blob/50123cbf5b66b018e8f61220197b5d26dda68aba/scenedetect/detectors/content_detector.py), BSD-3-Clause. The browser compares HSV values from small canvas frames. [MP4Box.js](https://github.com/gpac/mp4box.js) supplies presentation times for MP4. Other clips use a 24 Hz estimate. Detection samples up to 2,400 frames and keeps the strongest eleven cuts. Flashes, fast pans, dissolves and very short shots need review.
* Camera moves use the [massless](https://github.com/ChuckGPTX/massless) renderer with its local depth estimate. No depth model is downloaded. Overlapping objects can show edge artifacts. A still is available when the browser cannot render a move.
* Supported mono or stereo reference audio is decoded locally, saved as a PCM WAV with [audiobuffer-to-wav](https://github.com/Jam3/audiobuffer-to-wav), and linked to the picture track. A warning appears if the browser cannot decode the audio.

## Check

Run `npm run check` and `STUDIO_SCREEN_DIR=docs/cuts node scripts/check-cuts.mjs`. Chrome at [1440 × 900](cuts-1440.json) and [390 × 844 with touch emulation](cuts-390.json) imported the [six-second animatic](../animatic/last-bend.mp4) and two pictures. It stopped a scan, restarted, detected the cut at four seconds, tested 1.5-second equal segments, moved a cut, split and rejoined, and added a cut at five seconds.

The test kept the first four seconds of the reference and applied a push-in and arc to the replacements. It forced a [decode failure on segment two](retry-390.jpg), completed segment three and retried segment two. Segment three kept its existing movie. The [editable timeline](timeline-1440.jpg) reopened after reload, and the 1920 × 1080 movie had 144 frames. The exported sound's energy envelope correlated at 0.99994 with the reference, with a level ratio of 0.996. The project file preserved the original clip, both new moves and the separate WAV. Thirty-second, twelve-segment boundary calculations have unit coverage.
