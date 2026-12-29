# Local video setup and proof

Open the paired launcher, choose **Pick the best available model** and **Make a video**. An installed Wan 2.1 VACE 1.3B model offers **Open Video**. When the runner reports the compact pack, its full compact name appears. If installation is available, the screen shows the reported size before asking to download. You can make silent clips of three to five seconds. An optional image guides the appearance. It does not lock either end frame.

In Library, a paired clip has **Reuse settings** for the model, prompt, shape, duration and seed. Supply any image again before generating.

## Offline checks

    npm run check
    node scripts/check-model-setup.mjs
    STUDIO_SCREEN_DIR=docs/clip-setup node scripts/check-video-save.mjs

At 1440 and 390 the save check simulates the standard and compact launcher reports. Each opens Video, sets the seed, sends one request, observes a pending job and retrieves the completed MP4. Chrome decodes five frames, reloads, checks details, compares downloaded bytes twice and restores settings. The simulated screenshots use the existing 640 × 360, four-second car preview for a three-second request. No inference occurs. These files verify the controls only.

## Native video check

Use the following only when the model is verified, the shared queue is free and this app has the generation slot. Build the browser app first and set `COMFYUI_DIR` to the shared folder.

    node scripts/prove-video.mjs --video
    node scripts/check-video-output.mjs

The first command uses a fresh Chrome profile and port. It limits submission to one exact request and checks subsequent polls against the accepted job identifier. It saves the native MP4 to `docs/local-runs/video.mp4` only after matching the response and Library downloads. The second command can run offline and rechecks the record, hashes, MP4 tracks, dimensions, duration and changes across five sampled frames. The expected output is a silent 512 × 288 clip at 16 fps. Review its content as well.
