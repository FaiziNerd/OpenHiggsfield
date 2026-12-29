# Browser studio route review

29 December 2026 · [Product map](screen-map.md) · [Public measurements](public-screen-inventory.md) · [Outstanding features](../browser-studio/docs/todo.md)

Chrome checked the routes below on the local browser build at 1440 and 390 pixels wide. Each check required visible main content and recorded uncaught errors, failed requests and horizontal page overflow. These checks cover rendering. They cannot verify account privileges, model results or visual identity. The full Next.js server has a separate route tree.

The image and video launchers passed prompt selection, model search and prompt transfer into the editor. App search retained the Soundscape query after opening its form and going back. The [procedural scene renderer](../browser-studio/scripts/render-previews.mjs) supplies all 64 browser previews. The studio uses original art, example prompts and titles.

## Navigation and local profile

After the public homepage finished loading at 390 pixels, the bottom bar exposed Home, Community, Generate, Library and Profile. Generate used `/start/imagine`, which resolved to the Image composer. Desktop Image and Video menus grouped four visual shortcuts above separate tool and model lists. The local studio uses its own media and skips hosted promotions.

In production Chrome the mobile bar opened Image, Community, Library and Profile. The Image composer left the bottom edge free for its own controls. On desktop the Image menu expanded features and models independently. The Video menu accepted the down arrow and Enter to open the full composer. A saved local display name survived reload, appeared in the Live Canvas lobby and remained editable before joining. Recent projects reopened the saved canvas, and Favourites opened the matching Library filter. Signed-in public profiles and cloud libraries were outside these checks.

## Model selection and animatic audio

At 1440 × 900 and 390 × 844, Chrome opened GPU, Sources and the Get started dialog. The initial view hid the connection fields. Tests supplied simulated local metadata to the production build using the same requests as the launcher and a directly accessible ComfyUI server.

- **Pick the best available model → Make an image** and **Choose a model** opened the paired Image composer with Z-Image Turbo selected. SDXL and SD 1.5 remain manual choices. The pairing token stayed out of browser storage.
- The simulated runner verified free-space warnings, explicit download actions, interrupted installation, retry and progress. A simulated Wan installation opened Video with a three-second duration. The [Desktop sequence](../browser-studio/docs/setup/desktop-start-390.jpg) checked separate installation, manual startup, restart, failed launch and successful polling. No simulation triggered an actual model download or Desktop launch.
- Real local runs used [Mini Pixel Art](../browser-studio/docs/local-runs/sprite.json) from Image and [Kokoro Q8](../browser-studio/docs/local-runs/speech.json) from Audio. The [Canvas template](../browser-studio/docs/local-runs/canvas.json) used speech generation and normalization. Each reopened in Library and downloaded in Chrome.
- In **Storyboard → Preview & export**, a four-second film used three test tones to distinguish the continuous soundtrack, a first recording extended with its shot from one to two seconds and a short recording in the final shot. Chrome checked playback, seek, an exported MP4 and the saved Editing Room timeline at both widths. Decoded audio at 0.4, 1.4, 2.4, 3.4 and 3.86 seconds matched the expected mix, including the gap between recordings and the short recording’s silent tail. Automated tests also cover edits to shot timing and cue links after portable timeline transfer.

## Additional workflow checks

Chrome at 1440 and 390 pixels verified the dedicated motion editor, storyboard planner, Canvas template duplication and Marketing Studio. The desktop motion run downloaded an MP4 and the narrow run downloaded a PNG. A four-frame storyboard opened in Cinema and created an animatic in Editing Room. Both layouts saved 4:5 and 9:16 campaign variants. The stored shot lists retained the product guide and opening message. Returning to discovery restored the prior scroll position. Desktop keyboard search and the mobile menu opened Motion Design.

The browser also understands the fragment routes `#/ai-image`, `#/ai-video`, `#/ai-influencer`, `#/image-editing`, `#/generate`, `#/marketing-studio`, `#/ai-motion-design` and `#/storyboard-generator`. See [studio tools](../browser-studio/docs/studio-tools.md) for output formats, storage and limitations.

## Live Canvas

The public Canvas guide describes simultaneous editing. The browser studio uses its own Yjs room at `#/canvas/room`. Chrome opened a saved template at 1440 × 900 and joined the room through an invite at 390 × 844. Two tabs synchronized without a WebSocket connection. Separate profiles repeated the check through the local relay. Editors saw each other's cursors, edited the name and prompt concurrently, added a note and saved distinct copies. The phone copy survived reload, later edits stayed separate and the starting canvas remained unchanged.

Graph tests also cover simultaneous rewiring, cycles, deleted boxes, private media and model replies. An editor must confirm a run in a shared room. No live model was invoked. This check used one computer. There is no hosted room history, account access control or shared media storage.

## Creation and import checks

The production build ran from a project subdirectory under Chrome at 1440 × 900 and 390 × 844. The public image editor showed a centered group of four overlapping pictures. The video editor exposed a left input panel and a three-step guide. The signed-out asset and editing pages showed only a shell during the comparison. Signed-in layouts and model output equivalence remain unverified.

| Action | Evidence from both widths |
|---|---|
| Download the notebook from Sources | The download matched the repository notebook byte for byte. **Import result** opened Library. The check did not run a Google GPU session. |
| Import and inspect files | Two JPEGs, an MP4 and a silent WAV survived a page reload. The comparison slider accepted keyboard input. |
| Send two pictures to Video | The start and end survived another reload and could be swapped. A model with no end slot blocked submission. Switching to a compatible workflow restored generation. |
| Set camera direction | Combining two camera moves, selecting sequential timing and reversing the order produced both directions in the expected order in a simulated ComfyUI request. Both frame uploads appeared in the graph. |
| Open Image | An example filled the prompt. A portrait aspect produced an 864 × 1152 request in the simulated local workflow. |
| Make a new edit | Reordered pictures, a clip, a sound track, the edit name, a vertical shape and two fades survived reload. Playback advanced the playhead. |

Chrome also opened the image and video launchers, both full composers, Assets, Editing Room, Video Edit, Recreate, Sources and the paired-frame app with no horizontal page overflow or uncaught errors. The browser used local fixture responses for generation. No provider account, model weights or real GPU were used. The browser studio passed 227 Vitest tests in 42 files, 17 helper tests, relay sync, TypeScript, boundaries, notices, placeholder checks and production build.

## Editing a moment

The public Editing Room displayed an upload panel, tool grid, demo, preview and stacked timeline at 1440 × 900. The 390 × 844 view reported desktop-only access. Our [Moments workflow](../browser-studio/docs/studio-tools.md#edit-a-moment) works at both widths, with the same timeline renderer in preview and export.

Chrome imported a locally recorded red clip with a moving white marker and stacked Colour and Relight from 0.40 to 1.10 seconds. Original preview stayed red. The edited preview turned grey and then brightened. Both widths also exercised focus, camera motion, perspective, removal, reordering, undo, redo and reload. In an initial check a reload before storage finished restored an earlier change. Wait until **Saving…** clears. A second check confirmed the two stacked effects persisted. The bundled sample opened with two effects, played and reopened after reload.

The exported 1920 × 1080 video decoded in Chrome at each width. The centre pixel was red before and after the interval and light grey inside it. Tests also cover cut boundaries, easing, clamping and portable timeline round trips. This verifies local WebGL transformations. Generative swaps, 3D scene reconstruction, long-video performance and results on physical phones remain unverified.

## Reframe

Open `#/ai/video/reframe` or `#/reframe`. The [local editing tools](../browser-studio/docs/studio-tools.md) support crop, fit, blurred edges, zoom and manual positioning. Editing Room keeps the settings per clip. At 1440 and 390 pixels, Chrome exported MP4s that decoded at 1080 × 1920. A two-color fixture confirmed the selected crop survived export. Automatic subject tracking and generative fill remain open.

## Homepage, GPU and Community

The signed-out public homepage showed a horizontal video rail, a GPU banner and a large promotion next to six model cards. Community had its own navigation, a centered film carousel and creator links. The static studio follows that arrangement with bundled previews, open-source credits and the configured model catalogue. It offers local setup and manual Colab transfer. It does not rent hosted machines, publish a public feed or reproduce account-specific offers.

Chrome exercised the production build under a project subdirectory at 1440 × 900 and 390 × 844. The [screen table](local-screen-check.md) carries the current captures.

| Action | Result |
|---|---|
| Navigate and search | Desktop carousel controls and the phone drawer opened. Keyboard search found a local project and selected Z-Image Turbo in the Image composer. Header spacing was also checked from 320 to 1440 pixels. |
| Inspect a GPU | A simulated ComfyUI connection returned free and total device memory. Workflow inspection distinguished installed, missing and unverified weights using metadata requests only. Google Colab → Import result opened Library. |
| Prepare lip sync | A blank PNG and a silent four-second WAV triggered the short-audio warning for a five-second shot. Three seconds and portrait orientation produced a simulated 448 × 768 graph with the expected audio trim. No inference ran. |
| Browse and remix | A saved example survived reload. Its video played, and one shot opened Video with the selected action and tracking move. Search found another story. Remix opened Cinema, and opening its share link created an independent project. A shot idea opened Image. |

The film browser offers four local examples with original three-shot planning exercises. Only the storyboard and camera directions transfer. Illustrative video clips stay outside the user's generated assets. Creators lists contributors to the open-source software. Projects and Shots show private browser data alongside examples. There is no account sync or hosted creator directory. See [studio tools](../browser-studio/docs/studio-tools.md) for workflow details.

## Portable project checks

Chrome transferred project files between independent browser profiles in both directions, from a 1440-pixel desktop viewport to a 390-pixel phone viewport and back. The tests passed file bytes in memory without an account or external service.

- **Cinema Studio** transferred The Signal as a JSON project. After reload the recipient opened the three shots and decoded all three pictures.
- **Editing Room** transferred two stills, one MP4, a silent WAV, a title, a styled caption and a cross-fade in a single `.ohfedit` file. Cancelling the preview left the new profile empty. Import preserved source sizes, decoded thumbnails, the audio track, caption styling, title and transition. A recipient rename survived reload.
- The production build passed the four changed screen checks at both widths. Unit tests also cover trims, crop, audio position, volume, independent source IDs, deduplication, missing media and malformed files. See the [transfer instructions](../browser-studio/docs/studio-tools.md#move-an-edit-between-browsers).

## Editing a region and animating a portrait

Chrome compared the public home, image and video launchers, image editor and influencer introduction against the production build at 1440 × 900 and 390 × 844. The public editor had a left-aligned launch action over photography and a stacked phone layout. The influencer screen offered a portrait selector. The new screens use the studio’s bundled example art. The public promotions, artwork and account-specific tools still differ.

| Check | Observed in both layouts |
|---|---|
| Edit a region | The desktop Image menu and phone drawer opened the editor. A box, undo and redo changed the selected area. A 200 × 120 fixture retained its outside pixel values through an exposure change and local removal. |
| Preview a prompt | A simulated ComfyUI request received two files in order and the instruction. A solid blue fixture response appeared inside the mask while the outside sample stayed unchanged. Saving the revision and sending it to Video opened a 200-pixel-wide start frame. |
| Use a portrait | The Bold example preselected the silver bob. A test picture and motion clip required permission before continuing. Saving an element and choosing Recreate opened Character swap with both inputs. The picture and video decoded again after reload. |

The prompt path uses Qwen Image Edit with a second image as a visual guide. The browser clips the model output to the selection. This does not establish native inpainting support or alignment quality. Removal samples nearby texture. Results on real model hardware, facial consistency and the quality of motion transfer remain unverified. No paid account or model weights were used.

## Local desktop and mobile captures

These earlier local renders predate the GPU and Community changes. See the [current screens](local-screen-check.md) for the updated build. Widths are in CSS pixels. Screenshots show placement and content at capture time. They do not establish feature completeness.

| Surface | Desktop | Mobile |
|---|---|---|
| home | [1440](screens/h-1440-home.jpg) | [390](screens/h-390-home.jpg) |
| image | [1440](screens/h-1440-image.jpg) | [390](screens/h-390-image.jpg) |
| video | [1440](screens/h-1440-video.jpg) | [390](screens/h-390-video.jpg) |
| apps | [1440](screens/h-1440-apps.jpg) | [390](screens/h-390-apps.jpg) |
| cinema | [1440](screens/h-1440-cinema.jpg) | [390](screens/h-390-cinema.jpg) |
| canvas | [1440](screens/h-1440-canvas.jpg) | [390](screens/h-390-canvas.jpg) |
| community | [1440](screens/h-1440-community.jpg) | [390](screens/h-390-community.jpg) |
| studios | [1440](screens/h-1440-studios.jpg) | [390](screens/h-390-studios.jpg) |
| editor | [1440](screens/h-1440-editor.jpg) | [390](screens/h-390-editor.jpg) |
| library | [1440](screens/h-1440-library.jpg) | [390](screens/h-390-library.jpg) |
| sources | [1440](screens/h-1440-sources.jpg) | [390](screens/h-390-sources.jpg) |

## Route checks

| Route | Desktop | Mobile |
|---|---:|---:|
| `#/` | Pass | Pass |
| `#/image` | Pass | Pass |
| `#/start/imagine` | Pass | Pass |
| `#/gallery/all` | Pass | Pass |
| `#/profile` | Pass | Pass |
| `#/ai/image` | Pass | Pass |
| `#/ai/video` | Pass | Pass |
| `#/assets` | Pass | Pass |
| `#/assets?import=colab` | Pass | Pass |
| `#/editing-room` | Pass | Pass |
| `#/editing-room?tool=moments` | Pass | Pass |
| `#/video` | Pass | Pass |
| `#/audio` | Pass | Pass |
| `#/studios` | Pass | Pass |
| `#/cinema` | Pass | Pass |
| `#/motion` | Pass | Pass |
| `#/motion-design` | Pass | Pass |
| `#/storyboard` | Pass | Pass |
| `#/storyboard-generator?mode=animatic` | Pass | Pass |
| `#/effects` | Pass | Pass |
| `#/apps` | Pass | Pass |
| `#/character` | Pass | Pass |
| `#/influencer` | Pass | Pass |
| `#/image-editing` | Pass | Pass |
| `#/ai-influencer` | Pass | Pass |
| `#/ai-influencer-studio` | Pass | Pass |
| `#/ai-influencer-studio?mode=photo` | Pass | Pass |
| `#/editor` | Pass | Pass |
| `#/canvas` | Pass | Pass |
| `#/canvas/room` | Pass | Pass |
| `#/agent` | Pass | Pass |
| `#/upscale` | Pass | Pass |
| `#/layers` | Pass | Pass |
| `#/moodboard` | Pass | Pass |
| `#/arena` | Pass | Pass |
| `#/mcp` | Pass | Pass |
| `#/community` | Pass | Pass |
| `#/gpu` | Pass | Pass |
| `#/video/lip-sync` | Pass | Pass |
| `#/community/projects` | Pass | Pass |
| `#/community/creators` | Pass | Pass |
| `#/community/originals` | Pass | Pass |
| `#/community/generations` | Pass | Pass |
| `#/community/saved` | Pass | Pass |
| `#/contests` | Pass | Pass |
| `#/learn` | Pass | Pass |
| `#/pricing` | Pass | Pass |
| `#/library` | Pass | Pass |
| `#/sources` | Pass | Pass |
| `#/todo` | Pass | Pass |
| `#/video/edit` | Pass | Pass |
| `#/video/recreate` | Pass | Pass |
| `#/apps/headshot` | Pass | Pass |
| `#/apps/nine-angles` | Pass | Pass |
| `#/apps/new-angle` | Pass | Pass |
| `#/apps/storyboard-sheet` | Pass | Pass |
| `#/apps/interior` | Pass | Pass |
| `#/apps/sketch` | Pass | Pass |
| `#/apps/skin` | Pass | Pass |
| `#/apps/relight` | Pass | Pass |
| `#/apps/colourise` | Pass | Pass |
| `#/apps/repair` | Pass | Pass |
| `#/apps/restyle` | Pass | Pass |
| `#/apps/match-style` | Pass | Pass |
| `#/apps/season` | Pass | Pass |
| `#/apps/expand` | Pass | Pass |
| `#/apps/face-swap` | Pass | Pass |
| `#/apps/outfit` | Pass | Pass |
| `#/apps/hair` | Pass | Pass |
| `#/apps/older` | Pass | Pass |
| `#/apps/pose` | Pass | Pass |
| `#/apps/character-sheet` | Pass | Pass |
| `#/apps/together` | Pass | Pass |
| `#/apps/animate` | Pass | Pass |
| `#/apps/start-end` | Pass | Pass |
| `#/apps/video-face` | Pass | Pass |
| `#/apps/video-restyle` | Pass | Pass |
| `#/apps/video-scene` | Pass | Pass |
| `#/apps/video-clean` | Pass | Pass |
| `#/apps/talking` | Pass | Pass |
| `#/apps/product-shot` | Pass | Pass |
| `#/apps/in-hand` | Pass | Pass |
| `#/apps/billboard` | Pass | Pass |
| `#/apps/packshots` | Pass | Pass |
| `#/apps/product-spin` | Pass | Pass |
| `#/apps/pour` | Pass | Pass |
| `#/apps/unbox` | Pass | Pass |
| `#/apps/ugc` | Pass | Pass |
| `#/apps/figurine` | Pass | Pass |
| `#/apps/voxel` | Pass | Pass |
| `#/apps/retro-3d` | Pass | Pass |
| `#/apps/trading-card` | Pass | Pass |
| `#/apps/comic` | Pass | Pass |
| `#/apps/game-intro` | Pass | Pass |
| `#/apps/sticker` | Pass | Pass |
| `#/apps/poster` | Pass | Pass |
| `#/apps/cover` | Pass | Pass |
| `#/apps/emoji` | Pass | Pass |
| `#/apps/miniature` | Pass | Pass |
| `#/apps/seamless` | Pass | Pass |
| `#/apps/soundscape` | Search and open | Search and open |
