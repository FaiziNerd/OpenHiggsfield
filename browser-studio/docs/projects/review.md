# Transfer an editable project

Open **Community → Projects**. Select an Editing Room project and **Save editable timeline** for an `.ohfedit` file. For a Cinema storyboard, select **Download with media** to get an `.openhiggsfield.json` file.

Both formats contain source media. A timeline includes the complete originals, even trimmed frames and muted sound. Choose files you have permission to share. There is no account or upload in this transfer.

On the receiving browser, open **Community → Projects → Open project file**. Review the title and counts. Choose **Remix in Editing Room** or **Import Cinema project**, or cancel before saving. The import uses new project and file identifiers. A missing or unreadable source prevents import. Reopen the original project to replace the source, download a new copy and retry.

## Verified in isolated profiles

    npm run check
    STUDIO_SCREEN_DIR=docs/projects node scripts/check-project-files.mjs

At 1440 and 390, one profile assembled a timeline from a still, a clip and a recording, added a fade, then created a separate Cinema project using a photo. A second profile imported each downloaded file. The checks renamed both copies, reloaded and exported them again. All media matched byte for byte, the timeline retained its edit parameters and the first profile stayed unchanged.

The second profile also rejected a truncated timeline, a missing Cinema image and an unreadable picture. Cancelling both valid previews left storage empty. Tests in `packages/studio-core/test/project-file.test.ts` cover duplicate identifiers, malformed takes and shapes, repeated media and transaction rollback.

See both `transfer-*.json` records and the review and imported screenshots. The files hold local copies. A copy sent to someone else cannot be revoked.
