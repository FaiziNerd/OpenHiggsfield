# Storyboard Generator

[Open Storyboard Generator](https://imagine-art.github.io/OpenHiggsfield/#/storyboard-generator) · [All tools](README.md)

Sketch a sequence in the browser before spending time generating images. For a first pass, choose **Manual**, enter these three lines and select **Create storyboard**.

```text
A paper boat floats toward a drain.
A hand reaches down from the pavement.
The boat sails across a bathtub.
```

- Use **Auto** for a paragraph. It groups sentences into up to eight shots and suggests framing and camera moves.
- Use **Fit to runtime** to scale every shot proportionally to a 15s, 30s, 60s or custom total length while keeping each shot between 1s and 12s. Undo restores the previous timing.
- For each shot, set the timing and framing. With a soundtrack, [Cut on the beat](animatic.md) can move every cut onto the music. **New sketch** draws a rough view of a built-in 3D scene using WebGL. Use **Set still** for your own artwork. **Previous still** swaps the last two versions. **Fill empty sketches** draws every described frame that has no still, using the same local 3D renderer. Existing pictures and audio are preserved. Cancel stops the batch without changing the storyboard; after success, one Undo restores the previous draft.
- To generate a picture, [connect Z-Image Turbo](../local-model.md) and choose **Z-Image draft**. You can add up to four cast references and pick one as a composition guide. Faces can vary between shots.
- **Split** asks where to cut a shot of at least 2 seconds. The first side keeps the original still, video, cast, camera and module details. The second side keeps the camera and cast and starts with empty actions and details. **Merge with next** joins adjacent shots when the total is 60 seconds or less. It keeps both actions in order and asks before dropping a reference image, video or module details from the second shot.

**Export contact sheet (PNG)** creates a single local picture of the current storyboard in shot order, including framing, camera move, duration and action summaries. Unassigned stills are labeled; no pictures are generated or uploaded. **Export shot list** downloads a CSV. **Open in Cinema Studio** saves the shot list, cast and stills as a [film project](cinema.md). For a timed movie with sound, [make an animatic](animatic.md).

**Replace storyboard** shows how many edited shots it will keep, add or remove before asking to confirm. Shots whose sentence is unchanged keep their title, timing, framing, still, recording and other details. A changed sentence counts as a new shot, and repeated sentences are matched in order. Save a copy before a large rewrite.
