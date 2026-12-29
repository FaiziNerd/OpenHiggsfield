# Original Series

Open **Import script or edit episodes** from Anime Studio or Short Drama. **Original Series** starts a landscape project at `#/original-series`. Short Drama maintains a separate portrait project at `#/studios/series/drama`. Both editors save a working draft in the current browser.

1. In **Script**, open a UTF-8 text or Fountain file. Review the text before choosing **Import episodes**. Sections beginning with one # become episodes. INT. and EXT. headings begin scenes. Put a speaker on a line above their dialogue. In a plain script, separate paragraphs become scenes. Import replaces the episode list after confirmation. The source remains available for another import. Later scene edits affect the scene list.
2. In **Cast**, name a role, add continuity notes and optionally attach a picture you can use. A speaker's name and portrait appear on every dialogue card assigned to that role. Notes stay private. Matching character names reuse the same cast entry on import. A role rename updates the scenes and leaves the source script untouched.
3. Rename or reorder episodes and scenes. In **Scene**, choose a 3D location and camera movement, edit the action and add dialogue. Scene length ranges from 3 to 45 seconds. Each line receives an equal share of the scene time. With no dialogue, the action becomes a caption. **Style** sets the palette, tempo, orientation, take resolution and still or video output. A still holds one line.
4. **Render pending** skips completed scenes. Stop the batch at any time. A failed scene shows a reason. Correct its inputs and use **Retry scene**. **New take** retains the earlier file. Old versions remain downloadable. Only takes with the current settings are eligible for the episode.
5. **Export episode** assembles the current takes at 1080p and saves a movie in Library. A 480p take keeps its original level of detail. **Open in Editing Room** makes a timeline where you can add sound or change the cut. Reopen an exported episode from Library using **Reopen edit**.

The built-in renderer makes silent animatics with original 3D backgrounds, moving cameras and dialogue cards. Portraits identify speakers. This editor does not synthesize actors, animate a portrait or generate speech. Saving a take in Library and in the series uses additional storage. Download your work before clearing site data.

## Browser check

From `browser-studio`, run `npm run check` and `node scripts/check-series.mjs`. Set `STUDIO_SCREEN_DIR=docs/series` on the second command to refresh the evidence. The check runs in fresh Chrome pages at [1440](episode-1440.json) and [390](episode-390.json) pixels with external requests blocked. It imports a two-episode script, attaches a cast portrait and verifies the same speaker in both episodes. It stops a render, retries a batch with a missing line, reloads, fixes the failed scene and compares the first scene's bytes. Both clips must survive export and reopen on the timeline.

The editor reads text tokens from [Fountain-js](https://github.com/jonnygreenwald/fountain-js), stores projects in [idb-keyval](https://github.com/jakearchibald/idb-keyval) and uses the existing WebGL scenes and WebCodecs timeline writer. [MP4Box.js](https://github.com/gpac/mp4box.js) checks the episode timestamps and track metadata.
