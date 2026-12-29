# Image and Video launchers

Compared the signed-out [Image](https://higgsfield.ai/ai-image) and [Video](https://higgsfield.ai/ai-video) pages with the browser studio in Chrome on 29 December 2026. We opened each pair side by side at 1440 × 900 and 390 × 844. Only the layout, controls and navigation were compared. Remote imagery, fonts and signed-in requests were blocked. The checked-in screenshots show our own pages and procedural scenes.

To repeat the local checks from the browser studio, run

```sh
npm run build
STUDIO_SCREEN_DIR=docs/launchers node scripts/check-launchers.mjs
```

The script uses fresh visits to both route spellings, a production build under a project subpath and a real 1120 × 630 JPEG from the studio. It fails on layout overflow, browser exceptions, unexpected network calls or lost inputs. It never submits a generation.

## First screen

| Item | Desktop | Phone |
| --- | --- | --- |
| Main section | Starts at 52 px, height 788 px | Starts at 52 px, height 532 px |
| Image heading | 896 × 216 at (272, 270) | 342 × 108 at (24, 136) |
| Video heading | 799 × 144 at (321, 310) | 342 × 108 at (24, 188) |
| Add image | 32 × 32 at (397, 648) | 32 × 32 at (36, 344) |
| Prompt | 474 × 48 at (441, 648) | 274 × 48 at (80, 344) |
| Generate | 120 × 80 at (923, 652) | 318 × 40 at (36, 448) |
| Video on a phone | Same form as Image with duration | Editor entry 170 × 48 at (110, 400) |

The original desktop section was 22 px too tall, the phone Video title wrapped to two lines and the mobile Image submit button was 8 px too tall. The controls above now match the measured public positions. The first three-step section begins at the same point and ends within 1 px at both sizes. Model names, available settings and the extra shortcut to the full editor reflect the locally supported inputs. The phone retains an accessible menu for the independent tools.

| Route | Screens | Editor handoff | Measurements |
| --- | --- | --- | --- |
| `#/image` and `#/ai-image` | [Desktop](image-1440.jpg), [phone](image-390.jpg) | [Desktop](image-handoff-1440.jpg), [phone](image-handoff-390.jpg) | [Desktop](image-1440.json), [phone](image-390.json) |
| `#/video` and `#/ai-video` | [Desktop](video-1440.jpg), [phone](video-390.jpg) | [Desktop](video-handoff-1440.jpg), [phone](video-handoff-390.jpg) | [Desktop](video-1440.json), [phone](video-390.json) |

## Interaction checks

- Image accepts a real file, explains why the sprite model cannot take a reference, blocks the incompatible submission and offers a model switch. The editor retains the picture and typed prompt.
- Video on desktop accepts a first frame and a length change before the full editor opens. The phone button opens the same form. Both keep the file, chosen length and prompt through the handoff. [Desktop](video-conflict-1440.jpg) and [phone](video-conflict-390.jpg) show the incompatible start frame. The suggested model accepts the picture and restores the action.
- The model search handles empty results. Choosing a model or opening an example returns to the prompt without submitting. Guide carousels can advance and return. Lesson links open a specific lesson and the accordion opens one answer at a time.
- There are three steps, seven image tools or three video comparisons, eleven learning destinations, ten answers, 54 image or 58 video links, and nine groups of footer links. The signed-out public subscription area was empty during the comparison. The browser studio shows actual local, browser and provider requirements. This section is shorter. Additional differences in lower-page controls and spacing are tracked separately from the local handoff checks.
