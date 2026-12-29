# OpenHiggsfield screen map

**Which code is here?** The [browser studio](../browser-studio/README.md) contains the static application. Start with the [verified routes](local-screen-check.md) and [runner guide](../runtime/README.md). The server research below covers a separate Next.js checkout. Source links for that checkout point to matching paths in [Fuobe at bad7364](https://github.com/workingprototype/Fuobe/tree/bad7364c8a70495e61ce4323b824b45e78428db1). Local additions are shown as file paths. The two implementations can differ at the same path.

[Public layout measurements, controls and outstanding routes](public-screen-inventory.md)

28 December 2026 · [Module plan](reuse-research.md) · [Sources](reuse-sources.md) · [Execution options](runtime-options.md)

Use this alongside the product plan. The layouts in the diagrams are proposed arrangements. The observation columns describe public views or official screenshots. Actions, error handling and handoffs are design requirements for this project, not claims that a competitor handles each edge case. Use independent branding and cleared assets. No signed-in visual match has been certified.

## Browser studio review

The [current review](browser-review.md) covers image and video composers, mixed-media Assets, Editing Room and manual Reframe. See [the capture table](local-screen-check.md) for both viewport sizes. Dynamic project and media identifiers depend on browser storage.

### Creation and navigation review, 29 December 2026

The signed-out reference and the static production build were compared in Chrome at 1440 × 900 and 390 × 844. The current screen table covers 57 routes and states. The app uses different artwork, its own identity and actual provider connections. Account-only views, hosted offers and model quality remain unverified.

| Public entry | Browser destination and behavior |
|---|---|
| Home and shortcuts | Image and Video open the full composers at `#/ai/image` and `#/ai/video`. Studios opens Cinema at `#/generate`. The Image and Video menus open four tools directly and expand features and models separately. The phone drawer retains search and the full list. |
| Model setup | `#/gpu`, `#/sources` and **Get started** offer automatic or manual model selection. Automatic checks match the selected task to local model files and workflow dependencies. Browser tools, the cloud notebook and Advanced setup are available separately. |
| Storyboard Generator | `#/storyboard-generator?mode=animatic` opens a four-frame example in a fresh browser. Add a soundtrack and shot recordings, preview, export locally or continue in Editing Room. |
| Phone navigation | Home, Community, Generate, Library and Profile stay within reach on discovery pages. `#/start/imagine` opens the Image composer. `#/gallery/all` opens Library with its optional filters. Editing screens hide the bar to leave room for the active controls. |
| `/profile` | `#/profile` shows a browser-local name, counts, recent projects and workspace settings. Live Canvas suggests the name before joining. Account management and cross-device profiles remain unavailable. |
| `/ai-image`, `/ai-video` | `#/image` and `#/video` retain the introductory guides. On phones the Video button opens the full composer. |
| `/image-editing` | `#/image-editing` has a full-width photographic launcher, mask selection, browser adjustments, texture removal and a ComfyUI proposal. `#/layers` remains available for separating objects. |
| `/ai-influencer` | `#/ai-influencer` shows three selectable examples. `#/ai-influencer-studio` opens the trait editor, and `#/ai-influencer-studio?mode=photo` accepts a portrait and optional motion clip. |
| `/editing-room` | Open **Moments** in the timeline or use `#/editing-room?tool=moments`. Choose a sample or local clip, drag a time range and layer exposure, colour, selective focus, camera or perspective edits. Desktop uses a side panel and separate lanes. Phones put controls below the preview. These local filters transform existing frames. Generative scene changes remain outside this workflow. |
| Other top links | `#/supercomputer`, `#/academy` and `#/community/contests` lead to the local Agent, Learn and Contests screens. The agent does not provision a cloud computer. |

## Public navigation

```text
Global bar   Media tools / agents / studios / community / learn     Search | Account
Discovery    Wide highlights · smaller model cards · launch a tool
Creation     Project or preset navigation | active shot / canvas | contextual settings
Return       My generations → inspect take → save element / edit / export
```

| Screen | What is visible | Interaction and handoff to implement |
|---|---|---|
| Home `/` | Dark horizontal header, three wide editorial previews, smaller tool cards in two rows and bright status badges. | A card opens a preset or model, preserving the previous browsing position. Give missing local models a setup action. |
| Apps `/apps` | Search on the left of a single row of category filters, large heading above. The results area had not loaded. | Search and category must compose. Selecting a preset should replace the generic prompt with its specific slots. Preserve inputs on back. |
| Image `/ai-image` | Full background example, centered explanation and dark horizontal composer. Attachment on the left, model and aspect below, bright action at right. | Allow prompt, image or both according to model. Surface incompatible reference counts before submitting. Return variations to history. |
| Video `/ai-video` | Similar composer with a duration chip between model and ratio. Large video sample behind. | Update duration, resolution, audio and frame slots when switching models. Do not discard an unsupported last frame without warning. |
| Cinema Studio `/generate` | Separate workspace. Narrow left rail for home, generations, elements, favorites, community and searchable projects. Centered overlapping covers and composer placeholder. | Create project → choose references → compose hero still → motion → generate a take. Keep the still if motion fails. Loaded editor internals were not visible. |
| Canvas `/canvas` | Dotted blue spatial background, floating cards, tabs for personal canvases and templates above a large sign-in area. | Open a template, duplicate a graph or join Live Canvas at `#/canvas/room`. Trusted editors share graph edits and cursors in local tabs or through the optional loopback relay. Each editor keeps local media. Hosted teams and account permissions remain unavailable. |
| Marketing Studio `/marketing-studio` | Magenta header, central input placeholder, templates/favorites/history controls. Search and category rail beside portrait example cards with small badges. | Choose a template → attach product → revise hook and presenter → review cost → save variants. Return to the same filtered list. |
| Influencer `/ai-influencer` | Full-height subject with selectable example portraits overlaid, explanation and launch button left. | Create or select an authorized character, preview variations, send an approved reference to the motion tool. |
| Popcorn `/storyboard-generator` | Centered storyboard launcher followed by a large demonstration area. | Expand a brief into ordered scene cards. Regenerate one card while holding the other characters and locations fixed. |
| Motion Design `/ai-motion-design` | Dark text-first landing view, centered compact action and a high-contrast demo stage. | Open a brief and timing editor. Preview the motion before rendering a reusable layer. |
| Image editor `/image-editing` | Left-aligned copy and wide action over a large reference photo. | Load an original, select the region and instruction, preview an independent revision and compare before accepting. |
| Community `/community` | Own header, search, central featured player with attribution and carousel selectors. Circular creator tiles below. | View work → creator → project. Offer remix only for a licensed project. Keep local drafts private. |

## Inside the studio

These are implementation sketches based on the tool guides `/creator-hub/help-center/tools` and Cinema Studio guide `/blog/cinema-studio-4-0-complete-guide`. The public launchers above do not establish the private editor layout.

| View | Proposed layout | Important transition |
|---|---|---|
| Film and shot list | Left sequence tree, center hero still, right camera, lens, lighting and aspect inspector, take strip below. | Select shot → see its own references and takes. Duplicating creates a new shot ID. Changing lens marks dependent takes stale. |
| Camera and blocking | Viewport with floor grid and handles, side presets, framing preview and path scrubber. | Save camera coordinates separately from a descriptive prompt. Warn if a backend only reads text. |
| Character and elements | Reference contact sheet, name and type, linked shots, rights and training status. | Rename without breaking links. Version the reference when replacing a picture. |
| Generation details | Large result with actions beside a compact metadata pane. | Reopen exact inputs, compare versions, make a favorite and add a take to the timeline without overwriting originals. |
| Edit and finish | Source bin, preview monitor, inspector and multitrack timeline. | Trim, reorder, caption and mix. Report missing media before export. Verify the selected range, audio sync and color mode in the output. |
| Script, anime and series | Episode rail, scene board, cast and style sheet, batch queue. | Lock continuity per series. Retry failed shots in place. Preserve episode order and variants. |
| Ads, shorts and product workflows | Source, target ratio and template on the left, variant grid centrally, copy and brand on the right. | Review claims, update a hook across ratios, export approved variations only. |
| Agent and automation | Conversation plus references beside a proposed shot plan and spend estimate. | Pause for approval before transfers or paid actions. Link each completed step to an editable project object. |

For server integration candidates and a comparison with the static client, use the [reuse plan](reuse-research.md). The [catalog index](reuse-sources.md) links individual apps, effects and mixed-media presets.

## Screen review checklist

- Compare desktop and narrow layouts using the same fixture. Record viewport, product version, account role, entry action, screenshot reference and expected destination. Keep a separate row per modal and tab.
- Test a fresh project, a restored project, missing permissions, missing models, active work, partial failure, cancel, reconnect and export. Keep input edits across recoverable errors.
- On a narrow viewport, collapse secondary navigation and inspectors before shrinking the primary preview. Preserve keyboard order, named controls, visible focus and status announcements.
- Track layout, actions, persisted data, output quality and rights independently. Mark an inaccessible state unverified. A visible control alone cannot close a workflow gap.

## Next.js server route index

The `fuobe-base` checkout at `1ab3d09d` contains 103 page entry points including internal, link, account and sharing routes. Parenthesized Next.js route groups are removed in the URL column. Brackets identify dynamic segments. Check redirects, mode values and authorization before counting a page as a distinct working screen. Use the parity studio’s public API guide `/quick-start` separately for vendor endpoint behavior.

| Local route pattern | File to inspect |
|---|---|
| `/ads/[brandId]` | [`src/app/(studio)/ads/[brandId]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/ads/%5BbrandId%5D/page.tsx) |
| `/ads/multiplier` | [`src/app/(studio)/ads/multiplier/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/ads/multiplier/page.tsx) |
| `/ads` | [`src/app/(studio)/ads/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/ads/page.tsx) |
| `/ads/start/[id]` | [`src/app/(studio)/ads/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/ads/start/%5Bid%5D/page.tsx) |
| `/apps/[id]` | [`src/app/(studio)/apps/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/apps/%5Bid%5D/page.tsx) |
| `/apps` | [`src/app/(studio)/apps/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/apps/page.tsx) |
| `/audio/[mode]` | [`src/app/(studio)/audio/[mode]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/audio/%5Bmode%5D/page.tsx) |
| `/audio` | [`src/app/(studio)/audio/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/audio/page.tsx) |
| `/canvas/[id]` | [`src/app/(studio)/canvas/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/canvas/%5Bid%5D/page.tsx) |
| `/canvas/draft/[id]` | [`src/app/(studio)/canvas/draft/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/canvas/draft/%5Bid%5D/page.tsx) |
| `/canvas` | [`src/app/(studio)/canvas/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/canvas/page.tsx) |
| `/canvas/saved/[id]` | [`src/app/(studio)/canvas/saved/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/canvas/saved/%5Bid%5D/page.tsx) |
| `/canvas/start/[id]` | [`src/app/(studio)/canvas/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/canvas/start/%5Bid%5D/page.tsx) |
| `/canvas/try/[id]` | [`src/app/(studio)/canvas/try/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/canvas/try/%5Bid%5D/page.tsx) |
| `/character-sheet` | [`src/app/(studio)/character-sheet/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/character-sheet/page.tsx) |
| `/character-swap/[id]` | [`src/app/(studio)/character-swap/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/character-swap/%5Bid%5D/page.tsx) |
| `/character-swap` | [`src/app/(studio)/character-swap/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/character-swap/page.tsx) |
| `/chat/make` | [`src/app/(studio)/chat/(make)/make/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/%28make%29/make/page.tsx) |
| `/chat/make/start/[id]` | [`src/app/(studio)/chat/(make)/make/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/%28make%29/make/start/%5Bid%5D/page.tsx) |
| `/chat/memory` | [`src/app/(studio)/chat/(make)/memory/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/%28make%29/memory/page.tsx) |
| `/chat/projects/[id]` | [`src/app/(studio)/chat/(make)/projects/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/%28make%29/projects/%5Bid%5D/page.tsx) |
| `/chat/scheduled` | [`src/app/(studio)/chat/(make)/scheduled/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/%28make%29/scheduled/page.tsx) |
| `/chat/skills` | [`src/app/(studio)/chat/(make)/skills/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/%28make%29/skills/page.tsx) |
| `/chat/[id]` | [`src/app/(studio)/chat/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/%5Bid%5D/page.tsx) |
| `/chat` | [`src/app/(studio)/chat/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/chat/page.tsx) |
| `/cinema/[id]` | [`src/app/(studio)/cinema/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/cinema/%5Bid%5D/page.tsx) |
| `/cinema` | [`src/app/(studio)/cinema/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/cinema/page.tsx) |
| `/cinema/start/[id]` | [`src/app/(studio)/cinema/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/cinema/start/%5Bid%5D/page.tsx) |
| `/color-grade` | [`src/app/(studio)/color-grade/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/color-grade/page.tsx) |
| `/connect` | [`src/app/(studio)/connect/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/connect/page.tsx) |
| `/content-factory/[id]` | [`src/app/(studio)/content-factory/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/content-factory/%5Bid%5D/page.tsx) |
| `/content-factory` | [`src/app/(studio)/content-factory/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/content-factory/page.tsx) |
| `/content-factory/start/[id]` | [`src/app/(studio)/content-factory/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/content-factory/start/%5Bid%5D/page.tsx) |
| `/create` | [`src/app/(studio)/create/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/create/page.tsx) |
| `/edit` | [`src/app/(studio)/edit/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/edit/page.tsx) |
| `/editor` | `src/app/(studio)/editor/page.tsx` |
| `/effects` | [`src/app/(studio)/effects/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/effects/page.tsx) |
| `/elements/[id]` | [`src/app/(studio)/elements/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/elements/%5Bid%5D/page.tsx) |
| `/elements` | [`src/app/(studio)/elements/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/elements/page.tsx) |
| `/elements/start/[id]` | [`src/app/(studio)/elements/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/elements/start/%5Bid%5D/page.tsx) |
| `/explainer/[id]` | [`src/app/(studio)/explainer/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/explainer/%5Bid%5D/page.tsx) |
| `/explainer` | [`src/app/(studio)/explainer/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/explainer/page.tsx) |
| `/explainer/start/[id]` | [`src/app/(studio)/explainer/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/explainer/start/%5Bid%5D/page.tsx) |
| `/extend` | [`src/app/(studio)/extend/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/extend/page.tsx) |
| `/faceless/[id]/[episode]` | [`src/app/(studio)/faceless/[id]/[episode]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/faceless/%5Bid%5D/%5Bepisode%5D/page.tsx) |
| `/faceless/[id]/new` | [`src/app/(studio)/faceless/[id]/new/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/faceless/%5Bid%5D/new/page.tsx) |
| `/faceless/[id]` | [`src/app/(studio)/faceless/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/faceless/%5Bid%5D/page.tsx) |
| `/faceless` | [`src/app/(studio)/faceless/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/faceless/page.tsx) |
| `/faceless/start/[id]` | [`src/app/(studio)/faceless/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/faceless/start/%5Bid%5D/page.tsx) |
| `/fashion-factory` | [`src/app/(studio)/fashion-factory/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/fashion-factory/page.tsx) |
| `/fx` | [`src/app/(studio)/fx/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/fx/page.tsx) |
| `/genjutsu` | [`src/app/(studio)/genjutsu/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/genjutsu/page.tsx) |
| `/image-to-3d` | [`src/app/(studio)/image-to-3d/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/image-to-3d/page.tsx) |
| `/image` | [`src/app/(studio)/image/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/image/page.tsx) |
| `/image/small-gpu` | [`src/app/(studio)/image/small-gpu/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/image/small-gpu/page.tsx) |
| `/influencer` | [`src/app/(studio)/influencer/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/influencer/page.tsx) |
| `/inpaint` | [`src/app/(studio)/inpaint/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/inpaint/page.tsx) |
| `/katana` | [`src/app/(studio)/katana/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/katana/page.tsx) |
| `/kinetic` | [`src/app/(studio)/kinetic/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/kinetic/page.tsx) |
| `/layers/[id]` | [`src/app/(studio)/layers/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/layers/%5Bid%5D/page.tsx) |
| `/layers` | [`src/app/(studio)/layers/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/layers/page.tsx) |
| `/library` | [`src/app/(studio)/library/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/library/page.tsx) |
| `/lipsync` | [`src/app/(studio)/lipsync/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/lipsync/page.tsx) |
| `/live-edit` | [`src/app/(studio)/live-edit/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/live-edit/page.tsx) |
| `/marketing/click-to-ad` | [`src/app/(studio)/marketing/click-to-ad/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/marketing/click-to-ad/page.tsx) |
| `/marketing/click-to-ad/start/[id]` | [`src/app/(studio)/marketing/click-to-ad/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/marketing/click-to-ad/start/%5Bid%5D/page.tsx) |
| `/marketing` | [`src/app/(studio)/marketing/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/marketing/page.tsx) |
| `/marketing/start/[id]` | [`src/app/(studio)/marketing/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/marketing/start/%5Bid%5D/page.tsx) |
| `/mixed-media` | [`src/app/(studio)/mixed-media/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/mixed-media/page.tsx) |
| `/moodboards` | [`src/app/(studio)/moodboards/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/moodboards/page.tsx) |
| `/motion-control` | [`src/app/(studio)/motion-control/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/motion-control/page.tsx) |
| `/motions-and-effects` | [`src/app/(studio)/motions-and-effects/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/motions-and-effects/page.tsx) |
| `/motions` | [`src/app/(studio)/motions/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/motions/page.tsx) |
| `/` | [`src/app/(studio)/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/page.tsx) |
| `/photodump` | [`src/app/(studio)/photodump/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/photodump/page.tsx) |
| `/privacy` | [`src/app/(studio)/privacy/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/privacy/page.tsx) |
| `/reframe` | [`src/app/(studio)/reframe/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/reframe/page.tsx) |
| `/settings/licences` | [`src/app/(studio)/settings/licences/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/settings/licences/page.tsx) |
| `/settings/models` | [`src/app/(studio)/settings/models/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/settings/models/page.tsx) |
| `/settings` | [`src/app/(studio)/settings/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/settings/page.tsx) |
| `/settings/runs/[id]` | [`src/app/(studio)/settings/runs/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/settings/runs/%5Bid%5D/page.tsx) |
| `/settings/runs` | [`src/app/(studio)/settings/runs/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/settings/runs/page.tsx) |
| `/settings/workers` | [`src/app/(studio)/settings/workers/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/settings/workers/page.tsx) |
| `/shorts/[id]` | [`src/app/(studio)/shorts/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/shorts/%5Bid%5D/page.tsx) |
| `/shorts` | [`src/app/(studio)/shorts/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/shorts/page.tsx) |
| `/storyboard` | [`src/app/(studio)/storyboard/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/storyboard/page.tsx) |
| `/storyboard/start/[id]` | [`src/app/(studio)/storyboard/start/[id]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/storyboard/start/%5Bid%5D/page.tsx) |
| `/studios` | [`src/app/(studio)/studios/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/studios/page.tsx) |
| `/terms` | [`src/app/(studio)/terms/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/terms/page.tsx) |
| `/upscale/[mode]` | [`src/app/(studio)/upscale/[mode]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/upscale/%5Bmode%5D/page.tsx) |
| `/upscale` | [`src/app/(studio)/upscale/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/upscale/page.tsx) |
| `/video-edit` | [`src/app/(studio)/video-edit/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/video-edit/page.tsx) |
| `/video-tools/[mode]` | [`src/app/(studio)/video-tools/[mode]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/video-tools/%5Bmode%5D/page.tsx) |
| `/video-tools` | [`src/app/(studio)/video-tools/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/video-tools/page.tsx) |
| `/video` | [`src/app/(studio)/video/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/video/page.tsx) |
| `/virality` | [`src/app/(studio)/virality/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/%28studio%29/virality/page.tsx) |
| `/c/[token]` | [`src/app/c/[token]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/c/%5Btoken%5D/page.tsx) |
| `/dev/kinetic-covers` | [`src/app/dev/kinetic-covers/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/dev/kinetic-covers/page.tsx) |
| `/link/allow` | [`src/app/link/allow/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/link/allow/page.tsx) |
| `/link/code` | [`src/app/link/code/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/link/code/page.tsx) |
| `/login` | [`src/app/login/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/login/page.tsx) |
| `/s/[token]` | [`src/app/s/[token]/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/s/%5Btoken%5D/page.tsx) |
| `/s/gone` | [`src/app/s/gone/page.tsx`](https://github.com/workingprototype/Fuobe/blob/bad7364c8a70495e61ce4323b824b45e78428db1/src/app/s/gone/page.tsx) |
