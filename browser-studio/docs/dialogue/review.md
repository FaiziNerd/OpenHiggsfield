# Two speakers

In **Audio → Two speakers**, choose two distinct voices. Start each turn with the speaker name and a colon, for example `Host: Is the gate open?` and `Guest: Yes, come in.` Continued lines belong to the same speaker. Choose a speed for each voice. The pause after a turn can be set from 0 to 10,000 ms.

**Make conversation** renders the turns in order with Kokoro in the browser and saves a mono 24 kHz WAV to Library. Play from any line, download the WAV and SRT captions or send the result to Editing Room. Changing a pause and choosing **Update conversation** reuses existing takes in the current tab. Edits to words, voice or speed replace only the affected takes. The speaker labels are kept in the captions. They are not read aloud.

The browser remembers the current draft on this device. Clear draft to remove that script, voice and timing selection on a shared computer. Removing the draft leaves exported recordings in Library. Limit the conversation to 5,000 English characters and 200 turns. This is preset speech synthesis with four built-in voices. It does not clone a voice.

## Verified recordings

On 29 December 2026 a fresh Chrome session on the test Mac used the shared Kokoro Q8 model, CMUdict and two verified voice files. The page was restricted to local requests. Rendering the three turns with Heart, Michael and Heart took 12.878 seconds. A listening check confirmed the words and the two distinct voices. After the first pause changed from 300 to 850 ms, all three takes were reused. The revised file contained exactly 13,200 extra zero samples between the first and second turns. Every other audio sample matched the first recording. Both versions were present in Library after reload.

| Output | Evidence |
| --- | --- |
| Original | [Draft](../local-runs/dialogue-draft.jpg) and [8.685-second WAV](../local-runs/dialogue-first.wav) |
| Edited | [Preview](../local-runs/dialogue.jpg), [9.235-second WAV](../local-runs/dialogue.wav), [SRT](../local-runs/dialogue.srt) and [timings and digests](../local-runs/dialogue.json) |
| Offline behavior | Desktop [draft](dialogue-draft-1440.jpg) and [result](dialogue-1440.jpg), phone [draft](dialogue-draft-390.jpg) and [result](dialogue-390.jpg) |

The offline behavior checks use a simulated worker with known PCM samples, cancellation, a failed guest line and retry. They cover both viewport sizes, speaker assignments, timing, playback, captions, Editing Room handoff and draft restoration. Run them from the browser studio with

```sh
npm run check
node scripts/check-dialogue.mjs
node scripts/check-dialogue-output.mjs
```

The last command verifies the recorded model outputs without running inference. The separate opt-in recording command `node scripts/check-dialogue.mjs --record` requires the launcher, `COMFYUI_DIR` and all four model files. It replaces the recorded evidence.

The [OpenHeyGen podcast parser](https://github.com/imagine-art/OpenHeyGen) is reused under Apache-2.0. [Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) is Apache-2.0. See [notices](../THIRD-PARTY-NOTICES.md) for CMUdict and the remaining components.
