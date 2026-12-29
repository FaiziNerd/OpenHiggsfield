# Add a timed effect to a video

Open **Audio → Sounds → Mix with video**. Choose a clip and an audio file from Library or your device. The mixer works with the original soundtrack as a whole, including any dialogue, music and background noise that are already together in it.

- **Start at** sets where the new sound starts in the video. **Skip** removes the beginning of the new sound. Both use seconds.
- **Fade** softens both edges. The sound ends when the clip ends or the recording runs out.
- **Automatically lower** adjusts either track as the other gets louder. Choose **Neither track** to keep levels fixed. **Reduce by** sets the maximum reduction.
- **Mix audio locally** creates a new video. Open it to play or download. The source files are unchanged.

[Desktop controls](mix-controls-1440.jpg) · [Phone controls](mix-controls-390.jpg) · [Desktop playback](mix-result-1440.jpg) · [Phone playback](mix-result-390.jpg)

## Export check

Run `npm run build && node scripts/check-sound-mix.mjs` in the browser studio. To update these captures, set `STUDIO_SCREEN_DIR=docs/sound` for the browser check. The test blocks external requests. It uses the studio’s four-second After Hours clip, part of [the original Kokoro recording](../local-runs/speech.wav) and calibration tones. No music or paid generation is involved.

The test applies a known recording, downloads the result, imports it again and mixes a second recording into it. The second recording starts at 0.4 seconds with a 0.3-second skip, 120-millisecond fades and a level of 50%. The test measures the decoded MP4 at both viewport sizes. The first short tone is skipped, the next fades in, gets quieter during speech and recovers before fading out. The right channel retains the spoken waveform. A quiet calibration tone remains in the background. The test also checks invalid timing, the phone dock clearance, video playback, the 96 video frames and both saved videos after reloading Library.

| Measurement | Recorded result |
| --- | --- |
| Speech correlation | 0.9962 |
| Voice level relative to input | 1.0044 |
| Background amplitude with a 0.006 input | 0.00603 |
| Added tone before, during and after speech | 0.04983, 0.01446, 0.04918 |
| Video track | 640 × 360, 24 fps, 4 seconds |

[Desktop measurements](mix-1440.json) · [Phone measurements](mix-390.json)

The 4.02-second player duration includes the final Opus packet. The mixer uses video timestamps to prevent this padding shifting the frame rate on repeated exports. It reuses the Editing Room’s Web Audio mixing approach with [MP4Box.js](https://github.com/gpac/mp4box.js) and [mp4-muxer](https://github.com/Vanilagy/mp4-muxer). Browser encoders and supported file types vary. Chrome on this Mac exported H.264 and Opus. On devices without WebCodecs the existing real-time recorder may save WebM.
