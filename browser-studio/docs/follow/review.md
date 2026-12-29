# Follow a moving detail

Open a video in Reframe or select a video clip in the Editing Room. Choose **Follow subject** and point to a distinct detail on the first frame. The arrow keys move the marker. Choose **Track subject** and let the browser analyze the source. You can stop the analysis.

Scrub through the result. The review menu jumps to changes of scene and uncertain matches. If the marker slips, point to the right detail and track again. You can remove an individual correction. Choose **Apply tracking** and use Fill to follow the target. Zoom controls the size of the crop. Fit and Blur pause following without erasing the path.

**Review tracking** lets you check or change the path. Points use the original video's clock, so trimming and splitting clips keep their timing. The editable timeline preserves the points. The movie export bakes the crop into the frames.

## Limits

This uses the existing MIT-licensed [oflow](https://github.com/anvaka/oflow) motion estimator and compares small image patches. It follows texture. Similar objects, a change of angle, low contrast, and occlusion can all confuse it. A subject near the edge cannot always be centered. The tracker samples up to twelve times a second with an 18,000-point ceiling. It holds uncertain matches for review and avoids interpolating across detected cuts.

## Browser check

Run `npm run check` and `STUDIO_SCREEN_DIR=docs/follow node scripts/check-follow.mjs`. The check builds a moving calibration target in a two-second source with a hard cut at one second. It selects the detail, tracks, reviews the cut, corrects the marker, tracks again, applies, splits the shot, reloads and checks the retained correction and editable timeline. It then downloads a 1080 × 1920 MP4 and samples ten decoded frames, including both sides of the cut.

| Chrome viewport | Export frames | Path points | Largest measured horizontal offset from center |
| --- | ---: | ---: | ---: |
| [1440 × 900](tracking-1440.json) | 48 | 24 | 3.55% |
| [390 × 844, touch emulation](tracking-390.json) | 48 | 24 | 4.40% |

The acceptance limit for this fixture is 6% of the frame width. The test runs locally without a model. Physical phone performance and tracking accuracy on unrelated footage were outside this check.
