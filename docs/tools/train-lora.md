# Train a LoRA

[Open Image](https://imagine-art.github.io/OpenHiggsfield/#/ai/image) · [All tools](README.md)

Train an adapter for a subject or style on your [connected ComfyUI server](../local-model.md#connect-comfyui-for-other-workflows). This experimental workflow can use substantial GPU memory. It uploads your training images to that server.

1. In Image, select **Open full editor** if the start screen appears. Choose **Train a LoRA → Check training support**. Select an installed SD 1.5 or SDXL checkpoint.
2. Pick 10 to 30 PNG, JPEG or WebP pictures under 20 MB each. Keep the subject near the centre. Training uses a 512 × 512 centre crop and one caption for the entire set.
3. Enter an **Adapter name** using up to 60 English letters, digits, hyphens or underscores. Include a distinctive trigger word in the caption, for example `glazepot ceramic teapot`. Set **Training steps** between 10 and 2,000.
4. Confirm that you can use and send the pictures. Choose **Train on … pictures** and wait for the output path.

ComfyUI saves the adapter under `output/loras/`. Move the resulting `.safetensors` file into `models/loras/` on that server to use it with a LoRA loader.

If the support check fails, check the server connection and whether ComfyUI has the `TrainLoraNode`, `SaveLoRA` and `CheckpointLoaderSimple` nodes.
