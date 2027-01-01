# Screenplay

Opens a film script, lists its scenes and turns the ones you choose into shots. It uses no model, no API key and no new package. The script stays in the browser.

1. Open a **Fountain** file (`.fountain` or `.txt`) or a **Final Draft** file (`.fdx`), or paste the text. For other programs and PDFs, export the script in one of these formats first.
2. Choose scenes. A short script starts with all of them, a long one with the first.
3. Click a scene to see its shots. **Add to storyboard** keeps what is there. **Replace storyboard** asks first.

| In the script | On the board |
| --- | --- |
| A sentence of action | One shot, with the same rules as **Scene to shots** |
| A speech | One shot with the time it takes to say it. A speech over 8 seconds is cut between sentences. |
| `(V.O.)`, `(O.S.)` | The speaker is heard and not cast in the shot |
| `(whispering)` | Goes into the action. A `(beat)` is left out. |
| A name above a speech | A new character, unless the cast has that name |
| `EXT. HARBOUR - DUSK` | "Outside Harbour, dusk." at the start of every shot, so that each prompt has the place |
| Scene 12 | Shots 12A, 12B, 12C. Numbers in the script are kept. |

Transitions, notes, sections, synopses and title pages are not turned into shots. The shots remember their scene in `shot.extras.screenplay`, and the list marks scenes that are on the board.

## Files

- `fountain.ts` and `final-draft.ts` read the two formats, `script.ts` puts either into scenes
- `shots.ts` makes shots and cast from scenes
- `open.ts` finds the format and the text encoding, and explains files it cannot read
