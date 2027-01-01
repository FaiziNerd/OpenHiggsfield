# Steady a clip

[Open Steady a clip](https://imagine-art.github.io/OpenHiggsfield/#/video/steady) · [All tools](README.md)

Smooth out a shaky handheld video in your browser. The clip is not uploaded, and no model or key is needed.

1. Add an MP4 up to 60 seconds long. From Library, open a clip's menu and choose **Steady a shaky clip**.
2. Pick a strength and select **Steady clip**. **Stop** leaves your original unchanged.
3. Drag the divider and choose **Play both** to compare. The result is saved to Library. **Download** keeps an MP4, and **Open in Editing Room** adds it to a timeline.

| Strength | Good for | Most it can crop from the width |
| --- | --- | --- |
| **Light** | Small tremors | 9% |
| **Standard** | A handheld shot | 17% |
| **Strong** | Walking and bumps | 26% |

The crop hides the edges that move as each frame is corrected. It is the same for the whole clip and only as large as the clip needs. Where a bump needs more than the limit, the tool eases off and some movement stays.

Pans, tilts, frame timing and sound are kept. Cuts are detected, so one shot does not pull on the next. A clip that is already steady is left alone.

## What it cannot fix

- Blur recorded during a fast shake stays in the picture, and can stand out more once the frame is still.
- A wobble within a single frame, sometimes called rolling shutter or jello, is not corrected.
- When a moving subject fills most of the picture, the tool can follow the subject instead of the background.

## How it works

Neighbouring frames are aligned on brightness at a small size to find each shift, turn and change of zoom. Areas that disagree with the rest, such as a person walking past, are ignored. A straight line is then fitted to the camera's path around each frame, and the full-size frame is redrawn on that path. The code is in [`steady.ts`](../../browser-studio/packages/on-device/src/steady.ts).

To check it in Chrome against a clip with known shake, run these commands in `browser-studio`:

```sh
npm run build
node scripts/check-steady.mjs
```
