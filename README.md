<h1 align="center">OpenHiggsfield</h1>

<p align="center">
  <strong>An open-source alternative to Higgsfield AI for cinematic video.</strong><br>
  Plan a sequence, direct the camera, and keep characters consistent across shots.
</p>

<p align="center">
  <a href="#the-signal">Example storyboard</a> ·
  <a href="#what-were-building">Planned features</a> ·
  <a href="https://github.com/imagine-art/OpenHiggsfield/issues/new">Suggest a workflow</a> ·
  <a href="https://discord.gg/ETFn9MzWvG">ImagineArt Discord</a>
</p>

![Three storyboard frames showing a woman approaching a coastal radio telescope, looking up, and holding a radio with a glowing dial.](docs/images/the-signal.jpg)

*The Signal · Concept art for the planned workflow, created separately from the studio.*

**Project status: Planning.** We're designing OpenHiggsfield at [ImagineArt](https://oss.imagine.art). This repository contains the project outline and storyboard. There's no app to install yet.

## The Signal

A field engineer walks toward a silent radio telescope. Halfway down the beach, she hears her own voice on the radio.

Here's how we'd direct that ten-second scene in OpenHiggsfield.

| Shot | Duration | Camera direction | Action |
| --- | ---: | --- | --- |
| 01 · Wide | 4 s | Track slowly behind the engineer at shoulder height. | She walks along the black sand toward the dish. |
| 02 · Close-up | 3 s | Push in on her profile, keeping the dish out of focus. | She stops and looks up as the static breaks. |
| 03 · Insert | 3 s | Hold on the radio with a slight handheld drift. | The dial lights up. A voice says, “Turn back.” |

Suppose the cut to her face feels too abrupt. You should be able to try a slower push-in on shot 02, compare both takes, and keep shots 01 and 03 exactly as they are. The same character reference, orange jacket, and blue evening light should carry through the edit.

## What we're building

- **Multi-shot storyboard.** Start with a prompt or a reference image. Arrange shots in order and set the duration of each one.
- **Camera controls and director presets.** Pick a move such as a dolly in, orbit, or tracking shot. Adjust its speed and framing, then save the settings for another scene.
- **Character continuity.** Share character and wardrobe references across shots while changing the action and camera angle.
- **Model choice.** Run a supported video model locally or connect a hosted provider with your own API key.

## Help shape the first release

[Describe a shot you struggle to make](https://github.com/imagine-art/OpenHiggsfield/issues/new). Tell us what the camera should do, what needs to stay consistent, and which model or hardware you use. A short shot list like the one above is enough.

For release updates, choose **Watch → Custom → Releases** at the top of this repository.

---

OpenHiggsfield is an independent ImagineArt project. It has no affiliation with Higgsfield AI.
