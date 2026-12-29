# Apps directory review

Compared the signed-out [Apps directory](https://higgsfield.ai/apps) and all eight category addresses below alongside the production build at 1440 × 900 and 390 × 844. Reviewed on 29 December 2026 in Chrome. First-party page resources loaded for the comparisons. Reference imagery and fonts were blocked. We measured the visible controls and card boxes after the entrance animation ended. Only the local screens are stored here.

## Differences addressed

- The old directory had seven groups on one long page. There are now eight direct category links plus All. Search and the current category travel together. Back and reload return to the selected group.
- Desktop now has a 1248 px content area at x=96. The heading starts at y=160 and the 44 px search and category row starts at y=276. Phone starts at x=16 with a two-line heading at y=76. Search sits above the horizontal category selector.
- The first row contains five large previews with separate action labels. The other seven rows use a more compact card. The complete Extras selection fits in one row, leaving seven expansion links. The phone version allows a horizontal swipe within each row.
- Individual category pages now use a five-column desktop grid and two columns on phones. Card images are inset. A compact desktop footer replaces the full marketing footer. Phones keep the five navigation shortcuts visible while browsing.
- The public animation initially places the category heading 20 px below its final position. The local page opens immediately at the settled position. The first category heading is at y=376 on desktop and y=400 on phones.

## Checked routes

| Public page | Local desktop | Local phone | Directory card count |
| --- | --- | --- | --- |
| [Apps](https://higgsfield.ai/apps) | [1440](apps-1440.jpg) | [390](apps-390.jpg) | 40 |
| [Professional](https://higgsfield.ai/apps/camera-motion) | [1440](camera-motion-1440.jpg) | [390](camera-motion-390.jpg) | 9 |
| [Enhance & Style](https://higgsfield.ai/apps/enhance-style) | [1440](enhance-style-1440.jpg) | [390](enhance-style-390.jpg) | 8 |
| [Face & Identity](https://higgsfield.ai/apps/face-identity) | [1440](face-identity-1440.jpg) | [390](face-identity-390.jpg) | 6 |
| [Video Editing](https://higgsfield.ai/apps/video-editing) | [1440](video-editing-1440.jpg) | [390](video-editing-390.jpg) | 6 |
| [Ads & Products](https://higgsfield.ai/apps/ads-products) | [1440](ads-products-1440.jpg) | [390](ads-products-390.jpg) | 20 |
| [Games & Characters](https://higgsfield.ai/apps/games-characters) | [1440](games-characters-1440.jpg) | [390](games-characters-390.jpg) | 10 |
| [Extras](https://higgsfield.ai/apps/extras) | [1440](extras-1440.jpg) | [390](extras-390.jpg) | 5 |
| [Studio picks](https://higgsfield.ai/apps/trending-templates) | [1440](trending-templates-1440.jpg) | [390](trending-templates-390.jpg) | 20 |

The original names, descriptions, badges and preview scenes in this project change text wrapping and the total scroll length. Input badges tell the user what to bring. The forms can appear in multiple useful categories. Studio picks is curated locally. The 49 distinct forms are checked separately in [Discovery](../discovery/review.md). This directory review covers navigation, layout and handoff. Provider availability, the behavior of individual tools and signed-in services are separate checks.

For every category, the JSON file next to its screenshot lists each card’s local destination. The [desktop](../discovery/forms-1440.json) and [phone](../discovery/forms-390.json) form reports map the destination to file slots, writable fields, available choices, intended output, catalog model and studio preview. A missing model means the user must first connect one that accepts the required inputs.

## Reproduce

In the browser studio run `npm run build`, then `node scripts/check-app-directory.mjs` and `node scripts/check-discovery.mjs`. Each check uses a fresh profile at both widths and blocks external requests. Set `STUDIO_SCREEN_DIR=docs/app-directory` for the directory check to refresh these captures and matching JSON measurements. The check verifies the heading, search field, category bar, the first two card locations, distinct destinations, Back and reload. [Phone after a swipe](apps-scrolled-390.jpg).
