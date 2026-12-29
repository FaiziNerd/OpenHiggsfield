# Getting started

[Open OpenHiggsfield](https://imagine-art.github.io/OpenHiggsfield/) in a recent browser. You can edit a clip and save the result without signing in. To return to the first screen later, open **GPU** or **Sources**.

## Edit a moment in a video

1. Choose **Use browser tools → Edit a video**, or open [Moments](https://imagine-art.github.io/OpenHiggsfield/#/editing-room?tool=moments) directly.
2. On an empty timeline, choose **Use sample**. If an earlier edit opens, use **Edits → New edit** and select **Moments**. The sample includes two effects.
3. Select an effect on the timeline. Drag its ends to change when it starts and stops, or enter **In (s)** and **Out (s)**. Adjust **Fade edges** to ease the change in and out.
4. Play the same section with **Original** and **Edited**. This switch changes the preview only. **Export** downloads the edited movie and saves a copy in [Library](https://imagine-art.github.io/OpenHiggsfield/#/assets).

![Moments with the sample video, effect controls and timeline](screens/preview/editing-room-tool-moments-1440.jpg)

To use your own footage, start a new edit and open **Media**. See [Editing Room](tools/editing-room.md) for cuts, titles and audio.

## Keep an editable copy

Give the edit a name and wait for **Saving…** to clear. You can reopen it from **Edits** in the same browser profile at the same address. The public site, a local launcher and a self-hosted copy each have separate storage.

To move to another computer, choose **Edits → Share or import timeline → Save editable timeline**. On the other computer, choose **Community → Projects → Open project file** and select the `.ohfedit` file. It contains the full originals, including trimmed footage and muted audio. Share the exported movie if others should only see the final cut.

## Try a browser model

Open **GPU → Pick the best available model**. The first run downloads the files for your choice.

- **Make pixel art** opens Mini Pixel Art. Try `a blue teapot with a yellow lid` and choose **Generate**. Use up to 12 English words for one object. The preview is enlarged, and the downloaded PNG is 16 × 16 pixels. First use needs up to 50 MB.
- **Make speech** opens Kokoro. Enter a short US English line, choose a voice and generate the audio. First use needs up to 124 MB. For a finished WAV with level adjustment and fades, open **Canvas → Templates → Local voiceover**, replace the script, select **Run all** and then **Download WAV**.

For larger images and video, [connect a local model](local-model.md) or [use a provider key](provider.md). For the rest of the studio, see the [tool guides](tools/README.md).
