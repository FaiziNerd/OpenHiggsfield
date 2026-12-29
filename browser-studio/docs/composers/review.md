# Image and Video editors

Compared [Image](https://higgsfield.ai/ai/image) and [Video](https://higgsfield.ai/ai/video) with production browser builds side by side in signed-out Chrome on 29 December 2026. The review covered 1440 × 900 and 390 × 844. No accounts were used. The public Image page exposed its empty layout. Video exposed desktop placeholders and a phone header. The form controls below those surfaces follow the public [generation guide](https://higgsfield.ai/creator-hub/help-center/getting-started/how-do-i-create-my-first-generation) and [mobile guide](https://higgsfield.ai/creator-hub/help-center/getting-started/how-do-i-use-the-higgsfield-mobile-website). We cannot verify the account-only UI visually.

## Changes and controls

- Image had oversized phone examples, a lower toolbar and a missing upload action on the browser model. The four tilted examples now have bounding boxes within 3 px of the public layout. View matches the 78 × 32 control at the right edge. A separate training entry remains available. The prompt bar stays usable in a fresh browser. If a model cannot take a reference it offers a switch and retains the picture.
- The model picker clears the previous search and filter after selection. Its automatic option checks for a compatible local model, falls back to a compatible browser model and opens setup if neither is available. Manual or paid models require an explicit choice.
- Video now has a 332 px desktop control column with three tabs, a preview, model selection, media, prompt, settings and a persistent submit control. The three guide cards measure 318 × 384 px. The desktop page omits the temporary promotional strip seen on the public loading page. On phones the working controls form one column with the guide below. Library is accessible from each editor.
- This browser studio uses local Library history and the selected model’s controls. Hosted credits, subscriptions and account chat history are outside the local editor. The browser check uses original JPEGs and never submits to a provider.

## Evidence

| Check | Desktop | Phone |
| --- | --- | --- |
| Image and prompt | [Image](image-1440.jpg) | [Image](image-390.jpg) |
| Image model filters | [Picker](image-models-1440.jpg) | [Picker](image-models-390.jpg) |
| Reference upload | [Image draft](image-reference-1440.jpg) | [Image draft](image-reference-390.jpg) |
| Video composer | [Video](video-1440.jpg) | [Video](video-390.jpg) |
| Models with two frames | [Picker](video-models-1440.jpg) | [Picker](video-models-390.jpg) |
| Two swapped images | [Frames](video-frames-1440.jpg) | [Frames](video-frames-390.jpg) |
| Reordered camera moves | [Settings](video-directions-1440.jpg) | [Settings](video-directions-390.jpg) |
| Sizes, frame order and choices | [JSON](composers-1440.json) | [JSON](composers-390.json) |

The test chooses a prompt, changes the seed and count, searches by model and input capability, applies and removes a style, attaches an image and verifies the seed after a model change. For Video it verifies local setup fallback, two frame uploads, swapping, reversal of camera order, disabling sound, and changing length, shape and resolution. Both forms reach Library. Reproduce from the browser studio with

```sh
npm run build
STUDIO_SCREEN_DIR=docs/composers node scripts/check-composers.mjs
```
