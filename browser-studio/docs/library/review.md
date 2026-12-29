# Library

Use **Import files** for photos, video and sound. Selecting two images in order opens a comparison slider. Use **Edit details** for a title and notes, or select several files and use **Set collection**. Search covers the original prompt, title, notes, collection, model and source tool.

Open a file to download its original bytes or save details as JSON. The JSON includes local item and parent identifiers, the prompt and annotations. Review those fields before sharing. Files, credentials and job handles stay out of the JSON. A saved image adjustment links to its source and the source links back. Local IDs are stripped from generation inputs before submission.

**Trash** retains files in this browser until you restore them, permanently delete them or clear site data. Permanent deletion checks saved projects, boards, edits, workflows and other Library records before freeing media. Download originals and editable project files to retain copies outside this browser.

## Checks

Run from `browser-studio` with Chrome available.

    npm run check
    STUDIO_SCREEN_DIR=docs/library node scripts/check-library.mjs
    node scripts/check-full-save.mjs
    node scripts/check-region.mjs

The Library check imports two original JPGs, a studio MP4 and an existing WAV in a fresh profile at each width. It opens media, operates the slider, edits a collection and favourites, verifies search by both notes and original prompt, moves two files, reloads, restores both, checks metadata, makes a local brightness adjustment, follows its source links in both directions, then tests single restore, cancel and permanent deletion. Downloads are compared byte for byte. See the selected, compare, trash and lineage screenshots and both verification files.

The full-size request and region checks use simulated responses. They cover prompt, model, size and seed reuse, download identity and mask boundaries without running a model. The database tests in `packages/studio-core/test/recycle.test.ts` cover migration, atomic batch rejection on stale selections, shared and unused media, and removal of local identifiers before provider calls.
