# Home and navigation checks

Compared the [public home page](https://higgsfield.ai/) with the browser studio at 1440 × 900 and 390 × 844 on 29 December 2026. Public images, fonts, scripts and text are excluded from this report. The comparison used public navigation, signed-out controls and their dimensions. This studio keeps its own name, illustrations, words, setup flow and local destinations. No private account was opened.

## Desktop

The original local navigation had wide text menus for Studios, Community and More. The revised menus align under their triggers, stay within the viewport and use a compact row or grid of illustrated links. The links below expand independently. Additional local links remain available in **More tools** and **More workspace**.

| Menu | Public layout | Measured local result |
| --- | --- | --- |
| [Image](menu-image-1440.jpg) and [Video](menu-video-1440.jpg) | Left edge at 8 px, four 177 × 124 cards, two lists of five expandable links | Left edge at 8 px and the same sizes, counts and expansion behavior |
| [Studios](menu-studios-1440.jpg) | Eleven 194 × 152 cards in four columns | Eleven 194 × 152 cards in four columns |
| [Community](menu-community-1440.jpg) | Three 174 × 132 cards followed by two groups of four links | Three 174 × 132 cards followed by two groups of four local and community links |
| [More](menu-more-1440.jpg) | Four 177 × 124 cards followed by two pairs of links | Four 177 × 124 cards and two pairs of links. Additional shortcuts expand on request |

The floating studio, community and additional menus sit within three CSS pixels of the measured public horizontal positions using the studio’s typefaces. The 52 px header uses a language picker and Library in the right action area. The public business-account destination has no corresponding paid account in this browser edition.

## Phone

The public header measured 52 px. The quick bar varied with page readiness. A previous [public profile review](../../../docs/browser-review.md#navigation-and-local-profile) observed five shortcuts. The latest signed-out capture showed just the header. The studio retains the five shortcuts on discovery pages and uses the [menu](drawer-390.jpg) for other tools. **Generate** opens the [Image composer](tap-generate-390.jpg), leaving its controls clear of the bottom bar. **Community**, **Library** and **Profile** opened their [community](tap-community-390.jpg), [library](tap-library-390.jpg) and [profile](tap-profile-390.jpg) views. Selecting the current page again closes the drawer.

## First viewport

The banner is conditional on the public site. This comparison uses the state with its banner visible. The local setup banner replaces the promotional content. It reduced from 216 to 198 px on phones, moving the first model card from y=804 to y=786. Cards grew from 98 to 124 px. The desktop model row moved from y=574 to y=576. The 320 px desktop and 208 px phone featured strips start at y=76. [Desktop geometry](geometry-1440.json) and [phone geometry](geometry-390.json) record exact values alongside the [desktop](home-1440.jpg) and [phone](home-390.jpg) views.

The lower home discovery sections, signed-in states and remote enterprise services need separate review. The desktop and phone navigation test covers the two expandable creator menus, hover, Escape, keyboard focus, search, mobile taps, a touch swipe, returning to the same scroll and carousel positions, reloading a selected model and opening setup. It blocks outside requests and never submits a generation.

Run `npm run build` then `node scripts/check-navigation.mjs` in `browser-studio` with Chrome installed. Use `STUDIO_SCREEN_DIR=docs/navigation` to refresh the studio images and measurements.
