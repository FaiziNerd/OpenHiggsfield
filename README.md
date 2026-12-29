<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/studio-dark.webp">
    <img src="docs/brand/studio-light.webp" width="100%" alt="OpenHiggsfield">
  </picture>
</h1>

<p align="center">Plan shots, edit photos and cut video in ImagineArt’s open-source browser studio.</p>

<p align="center">
  <a href="https://github.com/imagine-art/OpenHiggsfield/actions/workflows/pages.yml"><img alt="Pages build" src="https://img.shields.io/github/actions/workflow/status/imagine-art/OpenHiggsfield/pages.yml?branch=main&amp;label=pages%20build"></a>
  <a href="https://github.com/imagine-art/OpenHiggsfield/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/imagine-art/OpenHiggsfield?color=d1fe17"></a>
  <a href="LICENSE"><img alt="Apache 2.0 licence" src="https://img.shields.io/badge/licence-Apache_2.0-d1fe17"></a>
  <a href="https://discord.gg/ETFn9MzWvG"><img alt="Join the Discord" src="https://img.shields.io/badge/Discord-Join-5865F2?logo=discord&amp;logoColor=white"></a>
</p>

<p align="center">
  <strong><a href="https://imagine-art.github.io/OpenHiggsfield/">Open the studio</a> &nbsp; · &nbsp; <a href="https://github.com/imagine-art/OpenHiggsfield/releases/latest">Download</a> &nbsp; · &nbsp; <a href="docs/">Docs</a></strong>
</p>

[![Editing Room with a sample car clip and controls for colour, focus and camera motion](docs/screens/preview/editing-room-tool-moments-1440.jpg)](https://imagine-art.github.io/OpenHiggsfield/#/editing-room?tool=moments)

## What you can make

| [![Film references in Cinema Studio](docs/screens/preview/cinema-1440.jpg)](https://imagine-art.github.io/OpenHiggsfield/#/cinema) | [![Camera path and strength controls beside a still](docs/screens/preview/motion-1440.jpg)](https://imagine-art.github.io/OpenHiggsfield/#/motion) |
| --- | --- |
| [**Short films**](https://imagine-art.github.io/OpenHiggsfield/#/cinema) · Plan a scene shot by shot. | [**Moving photos**](https://imagine-art.github.io/OpenHiggsfield/#/motion) · Add a slow push into a still. |
| [![A portrait crop over a wide video frame](docs/screens/preview/reframe-1440.jpg)](https://imagine-art.github.io/OpenHiggsfield/#/reframe) | [![Title and animation controls in Motion Design](docs/screens/preview/motion-design-1440.jpg)](https://imagine-art.github.io/OpenHiggsfield/#/motion-design) |
| [**Vertical clips**](https://imagine-art.github.io/OpenHiggsfield/#/reframe) · Crop a wide shot for a phone. | [**Animated titles**](https://imagine-art.github.io/OpenHiggsfield/#/motion-design) · Make a title or logo move. |

## Choose a model or start in the browser

On a first visit the studio offers two choices. To return to them later, open **GPU** or **Sources**.

- **Pick the best available model** asks what you want to make. Choose **Make an image** to check for [Z-Image Turbo](https://huggingface.co/Comfy-Org/Z-Image-Turbo) (Apache-2.0). On a compatible paired computer, choose **Download model** for the 12.2 GB package or **Open Image** if it’s already installed. In Image, open **Size** to switch from Draft to Full. A full square is 768 × 768. [Other shapes and sizes](browser-studio/docs/studio-tools.md#native-image-size). **Make speech** opens Kokoro in Audio. The first speech job needs up to 124 MB.
- **Make pixel art** opens Mini Pixel Art in Image. Describe one object in up to 12 English words, then choose **Generate**. The first use needs up to 50 MB. This model draws a 16 × 16 PNG. The viewer enlarges the preview and preserves the original pixels in the download. See the [actual result](browser-studio/docs/local-runs/sprite.jpg), [PNG](browser-studio/docs/local-runs/sprite.png) and [run details](browser-studio/docs/local-runs/sprite.json).
- **Choose a model** shows which supported local models are ready. The check reads the installed tools and files without generating.
- **Choose a model → Use a provider** opens the [private launcher instructions](#use-a-provider-for-one-image). Opening an image model does not send a prompt.
- **Use browser tools** opens local editors for photos, video, motion and storyboards. **Use the cloud** opens a separate Google Colab notebook for review. Availability and charges depend on your account.
- **Advanced** contains pairing, server settings, provider keys and workflow checks. Restricted SDXL and SD 1.5 downloads remain manual and require a separate license review.

![Two choices for getting started on a phone](browser-studio/docs/setup/first-start-390.jpg)

For local model generation, [download the desktop launcher](https://github.com/imagine-art/OpenHiggsfield/releases/latest), unzip it and open **Start OpenHiggsfield**. Choose an image or video task. If prompted, choose **Start ComfyUI Desktop** and wait while the studio checks for models. If the separate app is missing, [install ComfyUI Desktop](https://www.comfy.org/download), complete its setup and restart the studio launcher. For a manual installation, open ComfyUI yourself and choose **Check again**. The launcher connects automatically on this computer. No model weights ship in the launcher. Check the download size and licence before approving a model. See the [launcher guide](runtime/README.md) for requirements and troubleshooting.

## Use a provider for one image

1. [Get the desktop launcher](https://github.com/imagine-art/OpenHiggsfield/releases/latest) and unzip it. Open **Start with provider**. The filename is `Start with provider.command` on macOS, `Start with provider.cmd` on Windows or `Start with provider.sh` on Linux.
2. Select fal, Replicate or ImagineArt with the arrow keys and press Enter. Paste your own API key into the private launcher prompt. Keep that window open for this session. The browser receives only the service name and local connection details.
3. In the tab that opens, select **Choose a model → Use a provider**. Review the service and select **Open Image**. The launcher supports FLUX.1 Schnell through fal or Replicate, and ImagineArt 1.5 through ImagineArt. These shortcuts accept text only.
4. Check the provider’s current pricing and your account limits. Write your prompt, select **Generate** and review the prompt and service before you confirm. Each approved request asks for one image and may incur a charge. If a request fails, check the provider history before trying again.

Close the launcher to end the session. Reopen **Start with provider** to switch services. Advanced setup remains available for separate connections.

## Give a storyboard sound

![Storyboard with soundtrack, frame timing and audio controls](docs/screens/preview/storyboard-generator-mode-animatic-1440.jpg)

Open [the animatic example](https://imagine-art.github.io/OpenHiggsfield/#/storyboard-generator?mode=animatic). Add a soundtrack and recordings to individual shots. **Preview & export** plays the timed mix and downloads a movie. **Open in Editing Room** saves the editable timeline and media in this browser. [Timing and storage details](browser-studio/docs/studio-tools.md#animatic-audio).

## Run locally from source

Use Node.js 22.18 or later and npm. These commands start the development preview. From an existing preview checkout, start at `cd browser-studio`.

```sh
git clone https://github.com/imagine-art/OpenHiggsfield.git
cd OpenHiggsfield
cd browser-studio
npm ci --ignore-scripts
npm start
```

The launcher builds the app, starts the local helper and opens the studio. For a static deployment run `npm run build` and serve `apps/web/dist` over HTTP or HTTPS. Build from the checkout so the notebook and licences in the parent directory are available. Keep the local helper on your own computer.

## Find tools and recent work

| Phone navigation | Local profile |
|---|---|
| ![Home with five shortcuts along the bottom](docs/screens/preview/home-390.jpg) | ![Local name, recent projects and workspace controls](docs/screens/preview/profile-390.jpg) |

On a phone, tap the lime button to open Image or use the menu for Video. **Profile** lets you reopen recent work and set the display name suggested in Live Canvas. The name and project list stay in this browser. On desktop, hover over Image or Video to find tools and models, or press the down arrow while focused on either link.

## Edit one area of a photo

![Image editing entry screen with the photo chooser](docs/screens/preview/image-editing-1440.jpg)

Open **Image → Edit image** or select **Edit a region** on a Library image. Paint the area, draw a box or subtract from the selection. **Adjust** changes brightness, contrast and saturation. **Remove** borrows nearby texture. Both run locally.

For **AI edit**, open **GPU → Pick the best available model → Edit a picture**. With Z-Image Turbo installed on the paired computer, describe what should appear in the selection and set the strength. The studio sends a 512 × 512 copy and matching mask to the local launcher. A manually connected Qwen Image Edit workflow can also accept the image and a visual guide. Compare the preview and save a new copy before continuing to Video or Layers. The [masked editor check](browser-studio/docs/studio-tools.md#edit-a-selection) uses a simulated model response.

## Create and animate a portrait

| Choose a look | Start with a portrait |
|---|---|
| ![Three selectable portrait presets](docs/screens/preview/ai-influencer-390.jpg) | ![Portrait upload and motion options](docs/screens/preview/ai-influencer-studio-mode-photo-390.jpg) |

Use **AI Influencer** to select a styling preset or start with your own photo. Confirm permission for the portrait and any motion reference. Save a reusable character or open Camera Moves, Recreate, Lip sync or Video. The destination opens for review before rendering.

## Choose where to generate

- **In the browser** you can plan shots, apply local adjustments, animate a camera and edit video. Some optional tools download model files on first use.
- **GPU** checks local ComfyUI node types and model files. The [local runner](runtime/README.md) can check hardware and recommend an image model.
- **Google Colab** uses a manual notebook workflow. Review licences and costs there, then import the resulting file in Library.
- **Sources → Advanced** accepts supported provider connections. Review provider pricing before generating.

![Model choices, browser tools and cloud access](docs/screens/preview/gpu-1440.jpg)

## Change one part of a video

![Editing Room with a demo video, a tool panel and the timeline](docs/screens/preview/editing-room-tool-moments-1440.jpg)

Open **Video → Editing Room → Moments**. Try the sample or choose a video. Select a time range, add lighting or camera effects, and compare **Original** with **Edited**. Export the movie or share a portable timeline. On a phone, the controls sit below the preview.

The [Moments tools](browser-studio/docs/studio-tools.md#edit-a-moment) use [glfx.js](https://github.com/evanw/glfx.js) under MIT for local WebGL processing. They adjust existing footage without a model download or provider account. Generative scene replacement requires other tools.

Open **Video → Edit** for [local frame interpolation and 10-bit HDR](browser-studio/docs/studio-tools.md#relay-and-verification). **Audio → Translate → My recording** replaces a soundtrack locally. These tools work best with short MP4 files in Chrome. See the [tested exports](browser-studio/docs/exports/exports.json) and [media and dependency review](browser-studio/docs/asset-review.md).

Open **Audio → Sounds → Mix with video** to add effects or a voiceover. Choose a clip and a recording from your device or Library. Set the cue time, trim the recording, fade both ends and choose which track gets quieter when the other plays. **Mix audio locally** saves a new video. [See the controls and export checks](browser-studio/docs/sound/review.md).

## Run a workflow

Open **Canvas → Local voiceover**. Replace the example with a short English sentence, choose a voice, then select **Run all**. Kokoro reads the script in this browser. The final step adjusts the peak to −3 dB and fades both ends. Use **Download WAV** or reopen either result in Library.

To make an unedited line, open **Audio → Speech**. [Listen to the sample WAV](browser-studio/docs/local-runs/speech.wav) or view its [Audio screen](browser-studio/docs/local-runs/speech.jpg).

The [completed local workflow](browser-studio/docs/local-runs/canvas.jpg) took 8.374 seconds on an M4 Pro. [Listen to its final WAV](browser-studio/docs/local-runs/canvas.wav) or [inspect the run](browser-studio/docs/local-runs/canvas.json).

The progress panel lists each step. Select a failed step, fix the input or connection and choose **Retry**. Unchanged earlier results saved in this browser can be reused. **Stop** interrupts speech and prevents later steps from starting. Check any external job before submitting again. [Workflow instructions and test coverage](browser-studio/docs/studio-tools.md#run-a-canvas).

## Edit a canvas together

![Live Canvas with starting graph, connection and room code controls](docs/screens/preview/canvas-room-1440.jpg)

In **Canvas → Work together**, open a blank room or start from a copy. Share the **Invite** link with a second tab in the same browser profile. Select **Join room** to edit the prompts, boxes and connections together. On a phone, use **Go to a box** and **Edit connections** to connect cards without dragging.

Use **Save & exit** to keep your copy before everyone leaves. Attachments and results stay with each editor. An [optional local relay](browser-studio/docs/studio-tools.md#relay-and-verification) lets trusted collaborators use separate browser profiles. Anyone with the code and connection can edit.

## Keep and share work

Library and projects use local browser storage. Export work before clearing site data. In **Community → Projects**, save a Cinema storyboard with media or a portable Editing Room timeline. A timeline includes the full originals, including trimmed footage and muted audio. Check permission before sharing.

![Community film selector and controls for exploring and remixing a storyboard](docs/screens/preview/community-1440.jpg)

## Verification and limits

Run `npm run check` and `npm run test:rooms` from `browser-studio/`. See the [studio tools guide](browser-studio/docs/studio-tools.md), [desktop and mobile screenshots](docs/local-screen-check.md), [workflow checks](docs/browser-review.md) and [third-party notices](browser-studio/THIRD-PARTY-NOTICES.md). Screenshots show the local implementation. Hosted GPU rental, public account feeds and access to proprietary models are outside this browser build.

The studio draws its 58 example stills and six silent preview loops with its [procedural 3D renderer](browser-studio/packages/scenes/src/shader.ts). They illustrate the controls. See [scene settings and file hashes](browser-studio/docs/preview-media.json). Run `node scripts/render-previews.mjs --check` to verify the shipped files or `node scripts/render-previews.mjs preview-build` to rebuild the examples in a separate directory with Chrome. Encoded bytes can vary across browser versions.
