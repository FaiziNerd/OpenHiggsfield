# Static build screen check

29 December 2026 · 57 routes and screen states · [Public comparison inventory](public-screen-inventory.md) · [Screen map](screen-map.md)

Chrome loaded the production build from a project subdirectory on a loopback server. The images show the first viewport at the listed CSS widths. The check flags empty pages, uncaught JavaScript exceptions and horizontal document overflow. It uses an empty browser profile without pairing or provider accounts. Empty, permission and setup states are expected. The captures do not verify all interactions, paid services, account-only screens or visual equivalence.

## Search the screenshots

Open [guide.html](screens/guide.html) from a local checkout. Search by route and use the arrow keys to switch screens. **Copy route** gives you the fragment to append to a studio URL. The guide reads its images from this folder and works offline.

The Pages workflow also includes the guide under `screen-guide/`, with a button to open each route. To prepare a site manually, build the production app first and then run `node docs/build-screen-guide.mjs --site` from the repository root. After changing the screenshot table, run `node docs/build-screen-guide.mjs` to refresh the route list.

## Workflow checks and limits

264 checks passed across 227 studio tests, 17 helper tests and 20 runtime tests. Browser exports were decoded locally. Generation used simulated responses. The Next.js application has a separate route tree. [See evidence and remaining differences](browser-review.md).

Chrome also tested the new model choices with simulated local inventories at both widths. Audio checks decoded an exported four-second animatic and matched its soundtrack, shot recordings and gaps to the preview. See [workflow details](browser-review.md#model-selection-and-animatic-audio).

### Hardware recommendation

The production build connected to the shared image runner at `127.0.0.1:8789` in Chrome. One status check on an Apple Silicon Mac with 24 GB of unified memory returned SDXL Base, a 1024 px target and batch size 1. The test confirmed that the pairing token stayed out of local storage and session storage. It made no install or generation request. The [Advanced setup example](screens/model-picker.png) uses a sample status response with illustrative free disk space.

## Repeat the screen check

Build the production files in `browser-studio/apps/web/dist` as described in the [README](../README.md). The [screen checker](check-screens.mjs) reads the table below, serves the build beneath a local project path and saves new captures in a temporary directory. It leaves the reviewed images unchanged. Use Node.js 22, Chrome and playwright-core. If playwright-core is missing, install it in a separate tools directory and set NODE_PATH to that directory’s node_modules. Run either command from this repository’s root.

```sh
node docs/check-screens.mjs
node docs/check-screens.mjs '#/ai/video/reframe'
```

## Desktop and phone captures

| Route | Desktop | Mobile | Check |
|---|---|---|---|
| `#/home` | [1440](screens/preview/home-1440.jpg) | [390](screens/preview/home-390.jpg) | Rendered |
| `#/start/imagine` | [1440](screens/preview/start-imagine-1440.jpg) | [390](screens/preview/start-imagine-390.jpg) | Rendered |
| `#/gallery/all` | [1440](screens/preview/gallery-all-1440.jpg) | [390](screens/preview/gallery-all-390.jpg) | Rendered |
| `#/profile` | [1440](screens/preview/profile-1440.jpg) | [390](screens/preview/profile-390.jpg) | Rendered |
| `#/image` | [1440](screens/preview/image-1440.jpg) | [390](screens/preview/image-390.jpg) | Rendered |
| `#/video` | [1440](screens/preview/video-1440.jpg) | [390](screens/preview/video-390.jpg) | Rendered |
| `#/audio` | [1440](screens/preview/audio-1440.jpg) | [390](screens/preview/audio-390.jpg) | Rendered |
| `#/studios` | [1440](screens/preview/studios-1440.jpg) | [390](screens/preview/studios-390.jpg) | Rendered |
| `#/cinema` | [1440](screens/preview/cinema-1440.jpg) | [390](screens/preview/cinema-390.jpg) | Rendered |
| `#/motion-design` | [1440](screens/preview/motion-design-1440.jpg) | [390](screens/preview/motion-design-390.jpg) | Rendered |
| `#/storyboard` | [1440](screens/preview/storyboard-1440.jpg) | [390](screens/preview/storyboard-390.jpg) | Rendered |
| `#/storyboard-generator?mode=animatic` | [1440](screens/preview/storyboard-generator-mode-animatic-1440.jpg) | [390](screens/preview/storyboard-generator-mode-animatic-390.jpg) | Rendered |
| `#/motion` | [1440](screens/preview/motion-1440.jpg) | [390](screens/preview/motion-390.jpg) | Rendered |
| `#/effects` | [1440](screens/preview/effects-1440.jpg) | [390](screens/preview/effects-390.jpg) | Rendered |
| `#/apps` | [1440](screens/preview/apps-1440.jpg) | [390](screens/preview/apps-390.jpg) | Rendered |
| `#/character` | [1440](screens/preview/character-1440.jpg) | [390](screens/preview/character-390.jpg) | Rendered |
| `#/image-editing` | [1440](screens/preview/image-editing-1440.jpg) | [390](screens/preview/image-editing-390.jpg) | Rendered |
| `#/ai-influencer` | [1440](screens/preview/ai-influencer-1440.jpg) | [390](screens/preview/ai-influencer-390.jpg) | Rendered |
| `#/ai-influencer-studio` | [1440](screens/preview/ai-influencer-studio-1440.jpg) | [390](screens/preview/ai-influencer-studio-390.jpg) | Rendered |
| `#/ai-influencer-studio?mode=photo` | [1440](screens/preview/ai-influencer-studio-mode-photo-1440.jpg) | [390](screens/preview/ai-influencer-studio-mode-photo-390.jpg) | Rendered |
| `#/influencer` | [1440](screens/preview/influencer-1440.jpg) | [390](screens/preview/influencer-390.jpg) | Rendered |
| `#/reframe` | [1440](screens/preview/reframe-1440.jpg) | [390](screens/preview/reframe-390.jpg) | Rendered |
| `#/editor` | [1440](screens/preview/editor-1440.jpg) | [390](screens/preview/editor-390.jpg) | Rendered |
| `#/canvas` | [1440](screens/preview/canvas-1440.jpg) | [390](screens/preview/canvas-390.jpg) | Rendered |
| `#/canvas/room` | [1440](screens/preview/canvas-room-1440.jpg) | [390](screens/preview/canvas-room-390.jpg) | Rendered |
| `#/agent` | [1440](screens/preview/agent-1440.jpg) | [390](screens/preview/agent-390.jpg) | Rendered |
| `#/upscale` | [1440](screens/preview/upscale-1440.jpg) | [390](screens/preview/upscale-390.jpg) | Rendered |
| `#/layers` | [1440](screens/preview/layers-1440.jpg) | [390](screens/preview/layers-390.jpg) | Rendered |
| `#/moodboard` | [1440](screens/preview/moodboard-1440.jpg) | [390](screens/preview/moodboard-390.jpg) | Rendered |
| `#/arena` | [1440](screens/preview/arena-1440.jpg) | [390](screens/preview/arena-390.jpg) | Rendered |
| `#/mcp` | [1440](screens/preview/mcp-1440.jpg) | [390](screens/preview/mcp-390.jpg) | Rendered |
| `#/gpu` | [1440](screens/preview/gpu-1440.jpg) | [390](screens/preview/gpu-390.jpg) | Rendered |
| `#/community/projects` | [1440](screens/preview/community-projects-1440.jpg) | [390](screens/preview/community-projects-390.jpg) | Rendered |
| `#/community/creators` | [1440](screens/preview/community-creators-1440.jpg) | [390](screens/preview/community-creators-390.jpg) | Rendered |
| `#/community/originals` | [1440](screens/preview/community-originals-1440.jpg) | [390](screens/preview/community-originals-390.jpg) | Rendered |
| `#/community/generations` | [1440](screens/preview/community-generations-1440.jpg) | [390](screens/preview/community-generations-390.jpg) | Rendered |
| `#/community/saved` | [1440](screens/preview/community-saved-1440.jpg) | [390](screens/preview/community-saved-390.jpg) | Rendered |
| `#/community` | [1440](screens/preview/community-1440.jpg) | [390](screens/preview/community-390.jpg) | Rendered |
| `#/contests` | [1440](screens/preview/contests-1440.jpg) | [390](screens/preview/contests-390.jpg) | Rendered |
| `#/learn` | [1440](screens/preview/learn-1440.jpg) | [390](screens/preview/learn-390.jpg) | Rendered |
| `#/pricing` | [1440](screens/preview/pricing-1440.jpg) | [390](screens/preview/pricing-390.jpg) | Rendered |
| `#/library` | [1440](screens/preview/library-1440.jpg) | [390](screens/preview/library-390.jpg) | Rendered |
| `#/sources` | [1440](screens/preview/sources-1440.jpg) | [390](screens/preview/sources-390.jpg) | Rendered |
| `#/languages` | [1440](screens/preview/languages-1440.jpg) | [390](screens/preview/languages-390.jpg) | Rendered |
| `#/todo` | [1440](screens/preview/todo-1440.jpg) | [390](screens/preview/todo-390.jpg) | Rendered |
| `#/studios/marketing` | [1440](screens/preview/studios-marketing-1440.jpg) | [390](screens/preview/studios-marketing-390.jpg) | Rendered |
| `#/video/edit` | [1440](screens/preview/video-edit-1440.jpg) | [390](screens/preview/video-edit-390.jpg) | Rendered |
| `#/video/lip-sync` | [1440](screens/preview/video-lip-sync-1440.jpg) | [390](screens/preview/video-lip-sync-390.jpg) | Rendered |
| `#/video/recreate` | [1440](screens/preview/video-recreate-1440.jpg) | [390](screens/preview/video-recreate-390.jpg) | Rendered |
| `#/apps/storyboard-sheet` | [1440](screens/preview/apps-storyboard-sheet-1440.jpg) | [390](screens/preview/apps-storyboard-sheet-390.jpg) | Rendered |
| `#/ai/image` | [1440](screens/preview/ai-image-1440.jpg) | [390](screens/preview/ai-image-390.jpg) | Rendered |
| `#/ai/video` | [1440](screens/preview/ai-video-1440.jpg) | [390](screens/preview/ai-video-390.jpg) | Rendered |
| `#/assets` | [1440](screens/preview/assets-1440.jpg) | [390](screens/preview/assets-390.jpg) | Rendered |
| `#/assets?import=colab` | [1440](screens/preview/assets-import-colab-1440.jpg) | [390](screens/preview/assets-import-colab-390.jpg) | Rendered |
| `#/editing-room` | [1440](screens/preview/editing-room-1440.jpg) | [390](screens/preview/editing-room-390.jpg) | Rendered |
| `#/editing-room?tool=moments` | [1440](screens/preview/editing-room-tool-moments-1440.jpg) | [390](screens/preview/editing-room-tool-moments-390.jpg) | Rendered |
| `#/ai/video/reframe` | [1440](screens/preview/ai-video-reframe-1440.jpg) | [390](screens/preview/ai-video-reframe-390.jpg) | Rendered |
