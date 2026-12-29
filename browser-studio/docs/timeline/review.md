# Editing Room output

The [Daybreak MP4](daybreak.mp4) is a local edit of two original stills from the studio reel and a previously recorded Kokoro voice test. It contains no video model output. Each still lasts two seconds. A 0.5 second dip to black overlaps the two pictures. The yellow caption runs from 0.25 to 1 second. The soundtrack starts at 0.25 seconds, skips 0.10 seconds of the recording and plays at half volume.

To reproduce with Chrome at 1440 and 390, run from `browser-studio`.

    npm run check
    STUDIO_SCREEN_DIR=docs/timeline node scripts/check-timeline.mjs

The test operates clip ordering, splitting, undo, redo, transitions, sound trimming, gain, SRT import, caption text, style, timing, SRT and VTT download, reload, playback and MP4 export. It downloads the result from Library again, checks the three source links and reopens the editable timeline.

Both runs decoded 84 frames of 1920 × 1080 H.264 over 3.5 seconds. Four preview frames were compared with the output, including the caption and the middle of the transition. The greatest absolute change in mean red, green or blue intensity was 0.114 out of 255.

The first Chrome test with AAC produced 44 ms of delay. The writer now prefers Opus in MP4 where supported. Repeating the test with Opus measured zero milliseconds of additional delay at 1 ms resolution. The decoded gain was 0.501. Browsers without that codec retain the AAC or real-time recording fallback. Timing and compatibility in other players may differ.

The verification records are [desktop](decoded-1440.json) and [phone viewport](decoded-390.json).
