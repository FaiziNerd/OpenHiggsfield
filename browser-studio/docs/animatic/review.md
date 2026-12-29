# Storyboard audio and export

Open **Storyboard** and plan your shots. Set stills, add a track under **Soundtrack**, and attach a separate recording to any shot. Delay is relative to the film start for the soundtrack and the shot start for a recording. A clip ends at its cut or at the end of its recording, whichever comes first. A delay longer than its available time makes the clip silent.

**Preview & export** opens a player. Seek with the slider or the numbered shots. **Export animatic** downloads a movie and adds it to Library. The successful export also saves the timeline, captions and source files in this browser. Choose **Open in Editing Room** in the preview, or **Reopen edit** in Library later. Changing the shot length moves its linked cues. Editing a recording's timing directly unlinks it.

For an editable copy on another device, open **Share editable timeline** and **Save editable timeline**. The file contains the media used in the edit. Draft text and timing stay in this browser. Save an animatic before leaving the draft to keep attached media.

## Check

Run `npm run check` and `STUDIO_SCREEN_DIR=docs/animatic node scripts/check-animatic.mjs`. The test imports two studio stills and existing local [narration](../local-runs/speech.wav) and [voiceover](../local-runs/canvas.wav). It moves the shot with its cue, changes both shot lengths, adjusts the volumes and delays, seeks and plays the [preview](preview-390.jpg), cancels the first export and retries. It opens the timeline, reloads, downloads the [six-second movie](last-bend.mp4) from Library, checks that it has identical bytes and decodes the exported frames and audio.

| Chrome | Frames at 1920 × 1080 | Soundtrack delay and measured gain | Shot delay and measured gain | Additional delay measured |
| --- | ---: | --- | --- | --- |
| [1440 × 900](animatic-1440.json) | 144 | 0.20 s, 0.250 | 0.50 s, 0.699 | 0 ms |
| [390 × 844, touch emulation](animatic-390.json) | 144 | 0.20 s, 0.250 | 0.50 s, 0.699 | 0 ms |

Both comparisons use five-millisecond energy windows and a one-millisecond search step. The decoded audio had correlation above 0.9998 against both input recordings. The export used H.264 and Opus. Browser codecs and player behaviour vary.

The test then uses **Reopen edit** on the saved movie. Shortening the first shot from 4 to 3.5 seconds moves the second caption from 4 to 3.5 seconds and the [linked cue](linked-1440.jpg) from 4.5 to 4 seconds. The downloaded editable file contains all four original sources byte for byte. This validates editing and composition. The movie uses existing stills and recordings.
