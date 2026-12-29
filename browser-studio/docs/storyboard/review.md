# A single shot, then a film

In Storyboard, **Auto** groups a brief into up to eight shots locally. It suggests framing and camera movement. **Manual** uses one line per shot. Add up to four cast pictures and attach a still to each shot you want to keep. Rebuilding replaces the shot list, stills and per-shot audio after confirmation. The cast pictures and full soundtrack stay.

**New sketch** draws a rough camera view from built-in scenes using the selected framing, move and a different camera angle. It uses WebGL. The scene palette and subjects are limited. Sketches do not match faces from references. **Previous still** swaps the current and previous image for one shot.

When Z-Image Turbo is connected, **Z-Image draft** requests a single generated picture for that shot. By default the request contains no cast image. Pick one optional guide for composition. If the request fails, the old shot stays in place. A guide cannot guarantee an identity match.

**Open in Cinema Studio** saves the selected stills, cast pictures, framing, descriptions and timing. Returning to Storyboard, select a saved film under **Open a saved storyboard** to create an independent planning copy. The copy takes the current pictures and whole-second shot lengths up to 12 seconds. It does not change the original film or include motion takes. To keep recorded audio with the shots, use the [animatic](../animatic/review.md) workflow.

## Production browser check

Run `npm run check` and `STUDIO_SCREEN_DIR=docs/storyboard node scripts/check-storyboard.mjs`. The test creates three shots from a brief, switches to two manual shots, imports a cast reference and two images, then renders two 1280 × 720 camera sketches for the second shot. It verifies distinct image bytes and restores the previous sketch. The test simulates a failed and retried Z-Image request with an existing JPEG, verifies the selected reference and prompt, then selects the genuine local sketch for the film. This step checks the controls and request only.

The test exports CSV, opens Cinema, reloads the saved project, checks every original image against the downloaded film project and reopens a planning copy. The first picture, chosen sketch and cast reference survive byte for byte. See [desktop measurements](storyboard-1440.json), [touch emulation measurements](storyboard-390.json), [sketch](sketch-390.jpg), [Cinema](cinema-1440.jpg) and the [restored board](restored-390.jpg).
