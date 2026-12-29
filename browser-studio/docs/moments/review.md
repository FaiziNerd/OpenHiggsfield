# Editing a time range

Open `#/editing-room?tool=moments`, choose **Upload video to edit** and add a clip. Set the range with **In (s)** and **Out (s)**, or drag either edge on its track. Choose another tool while the current range is selected to stack effects. **Original** lets you inspect a frame without effects. Export always includes the applied edits.

## Browser verification

    npm run check
    STUDIO_SCREEN_DIR=docs/moments node scripts/check-moments.mjs

In Chrome at 1440 and 390, the test trims the original four-second car clip to two seconds. It applies Colour and Relight between 0.50 and 1.50 seconds, changes their order, removes an effect, checks undo and redo, drags a range handle, restores the range and reloads. It also adds and removes Selective focus, Move camera and Change angle individually, verifies a pixel change each time and checks the previous picture returns.

The test leaves **Original** selected during export. It decodes a 48-frame silent H.264 movie at 1920 × 1080 and compares frame colors at the start, middle and end. Color is preserved outside the range. Inside, mean RGB channels are 148.745 in the preview and approximately 148.736 in the export. The average per-pixel difference between the largest and smallest color channels drops from 60.78 in the original to 0.002 in the exported middle frame.

See the [desktop measurements](verified-1440.json) and [phone viewport measurements](verified-390.json). These effects operate on existing pixels using [glfx.js](https://github.com/evanw/glfx.js). They require WebGL.
