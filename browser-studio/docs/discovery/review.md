# Finding and reopening a tool

In **Apps**, choose a category and type in Search. **All apps** inside a form goes back to the filtered list. In **Effects**, use the category buttons and search field together. Opening a result adds its identifier to the address, so Back dismisses the form.

The last eight edited forms keep their files and answers in memory in this tab. **Clear inputs** resets the form and releases its file previews. Reloading or closing the tab clears drafts. Only filter text, category and the tool identifier are included in links.

## Verified interactions

After `npm run build`, run `node scripts/check-discovery.mjs` in the browser studio. Add `STUDIO_SCREEN_DIR=docs/discovery` before the command to refresh the evidence. The check runs in Chrome from a production subpath, blocks external requests, verifies filter combinations and returns to a filled form through browser history. It opens every listed form with local JPEG, MP4 or WAV files as appropriate. It checks the available choices, fields and media types. The model shown is a catalog entry, which may require a separate connection.

| Interaction | 1440 × 900 | 390 × 844 |
| --- | --- | --- |
| Category and search together | [Apps](apps-filtered-1440.jpg) | [Apps](apps-filtered-390.jpg) |
| Draft with picture, text and style | [App form](app-inputs-1440.jpg) | [App form](app-inputs-390.jpg) |
| Filtered effect directory | [Effects](effects-filtered-1440.jpg) | [Effects](effects-filtered-390.jpg) |
| Picture and required effect detail | [Effect form](effect-inputs-1440.jpg) | [Effect form](effect-inputs-390.jpg) |
| File slots for the full local app catalog | [Report](forms-1440.json) | [Report](forms-390.json) |

Run `npm test -- apps/web/src/features/apps/inputs.test.ts` to verify the model matching and attachment order. The tests use local descriptions of compatible models. The checks cover form behavior, with model inference and individual public route comparisons tracked separately.
