# Reframe

Run from `browser-studio` with Chrome.

    npm run check
    STUDIO_SCREEN_DIR=docs/reframe node scripts/check-reframe.mjs

In two fresh profiles, the check opens a still, compares the far left and right crops, resets positioning, tests black and blurred borders, and downloads the 1080 × 1920 PNG both directly and through Library. Both downloads contain the same bytes.

The test then imports the four-second car video through Library, follows **Reframe**, plays it, pauses and sets position and zoom. In Editing Room, two cuts create three independent sections. The first uses Fill at 120% with left and bottom alignment. The second uses Fit. The third uses Blur. All three controls retain their settings after a reload.

The MP4 has 96 frames at 1080 × 1920. The largest difference between the preview and exported frames in mean red, green or blue intensity was 0.525 out of 255. The fitted section has black upper and lower borders. The blurred section fills both with a softened version of the scene.

See [desktop measurements](verified-1440.json), [phone viewport measurements](verified-390.json) and the [split timeline](three-sections-390.jpg).
