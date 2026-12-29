# Editing and reopening layers

Start with a picture at **Layers**. The default **Exact area** selection works offline. Draw a box or paint over a detail, then choose **Lift object and fill hole**. The browser copies nearby texture into the hole using the existing [massless](https://github.com/ChuckGPTX/massless) PatchMatch worker. For difficult backgrounds, check the filled area before saving. Undo is available.

Select a layer to drag, scale, reorder, rename, hide or change opacity. **Edit mask** isolates the current layer. Paint to hide detail or restore previously hidden pixels. **View mask** shows the combined alpha in black and white. **Add text** creates a single editable line. Change its wording, colour and scale, or move it like an object.

## Which file to save

* **Visible layers as one PNG** exports the visible image with transparency and stores a copy in Library.
* **Separate PNGs** saves the individual layers in a ZIP, including hidden layers.
* **Layered file** downloads an OpenRaster archive. Return to Layers and choose **Reopen studio file** to pick it up again. This app reopens its own exports with their studio metadata. Other OpenRaster editors can use the raster layers and may discard this extra metadata if they resave. The archive contains hidden layers and the original pixels behind masks. Use a visible PNG when sharing only the finished image.

The [fflate](https://github.com/101arrowz/fflate) reader accepts this studio's stored entries with bounded dimensions and sizes. An editable file supports up to 100 layers, 32 million source pixels per layer, 48 million in total, 4 MB of metadata and 200 MB overall. The project stores original layer pixels and mask strokes. It does not include a browser's undo stack or unsaved selection marks.

## Verification

Run `npm run check` then `STUDIO_SCREEN_DIR=docs/layers node scripts/check-layers.mjs`. Chrome opened a 1120 × 630 studio-rendered JPEG, lifted the wheel detail, filled the hole, moved and scaled the cutout to 140%, adjusted opacity to 90%, masked and restored pixels, added text, reordered layers and hid the base. The check read the downloaded PNG, ZIP, OpenRaster metadata, per-layer pixels and merged preview. After a reload it rejected a truncated project and reopened the full one.

Both [desktop](layers-1440.json) and [touch emulation](layers-390.json) produced byte-identical visible PNGs before and after reopening, including 682,393 fully transparent pixels and 14,240 partially transparent pixels. Editing the text changed the output. Clearing the mask restored 1,710 more pixels in the cutout. Showing the base made every pixel opaque. See the [stack](stack-1440.jpg), [mask](mask-390.jpg) and [reopened layers](reopened-390.jpg).

These checks cover manual selection and local texture fill. The optional model-based Person and Anything modes require separate checks.
