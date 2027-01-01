import { useMemo, useState } from "react";
import { selectShot, updateProject, useProject } from "../../core/store.ts";
import type { UiModule } from "../../modules.ts";
import { openScript, readScript } from "./open.ts";
import type { Script } from "./script.ts";
import { addScenes, newCast, onBoard, sceneShots } from "./shots.ts";
import "./style.css";

const EXAMPLE = "INT. LIGHTHOUSE - NIGHT\n\nMira climbs the stairs.\n\nMIRA\nThe light is back.";
/** More shots than this are a lot to add by accident. */
const MANY = 60;

interface Opened { script: Script; name: string; chosen: ReadonlySet<number> }
let last: Opened | undefined; // still there after a look at another tab

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function Screenplay() {
  const project = useProject();
  const [opened, setOpened] = useState(last);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [withPlace, setWithPlace] = useState(true);
  const [look, setLook] = useState(0);

  const show = (next: Opened | undefined) => setOpened((last = next));
  const start = (script: Script, name: string) => {
    const counts = script.scenes.map((s) => sceneShots(s, []).length);
    const all = counts.reduce((a, b) => a + b, 0) <= MANY;
    const firstFull = counts.findIndex((n) => n > 0);
    show({ script, name, chosen: new Set(counts.flatMap((n, i) => (n && (all || i === firstFull) ? [i] : []))) });
    setLook(firstFull);
    setStatus("");
  };
  const attempt = async (work: () => Script | Promise<Script>, name: string) => {
    try {
      start(await work(), name);
      setText("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "This script could not be read.");
    }
  };

  const scenes = opened?.script.scenes;
  const cast = useMemo(() => (scenes ? [...project.characters, ...newCast(scenes, project.characters)] : []), [scenes, project.characters]);
  const plans = useMemo(() => (scenes ?? []).map((s) => sceneShots(s, cast, withPlace)), [scenes, cast, withPlace]);

  if (!opened || !scenes)
    return (
      <>
        <h2>Start from a screenplay</h2>
        <p className="muted">Open a script and choose the scenes to storyboard. Reads Fountain (.fountain, .txt) and Final Draft (.fdx) files. The script stays in this browser.</p>
        <label>Open a script<input type="file" accept=".fountain,.spmd,.txt,.fdx" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void attempt(() => openScript(file), file.name); }} /></label>
        <label>Or paste it<textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} /></label>
        <div className="row"><button disabled={!text.trim()} onClick={() => void attempt(() => readScript(text), "Pasted script")}>Read script</button></div>
        <p role="status">{status}</p>
      </>
    );

  const { script, chosen } = opened;
  const picked = scenes.filter((_, i) => chosen.has(i));
  const shots = plans.filter((_, i) => chosen.has(i)).flat();
  const people = newCast(picked, project.characters);
  const usable = plans.flatMap((p, i) => (p.length ? [i] : []));
  const choose = (next: Iterable<number>) => show({ ...opened, chosen: new Set(next) });
  const toggle = (i: number) => choose(chosen.has(i) ? [...chosen].filter((n) => n !== i) : [...chosen, i]);
  const use = (replace: boolean) => {
    if (replace && project.shots.length && !confirm("Replace every shot in the storyboard?")) return;
    const known = new Set(project.shots.map((s) => s.id));
    let first = "";
    updateProject((p) => {
      const next = addScenes(p, script, picked, { replace, withPlace });
      first = next.shots.find((s) => !known.has(s.id))?.id ?? "";
      return next;
    });
    if (first) selectShot(first);
    setStatus(`Added ${count(shots.length, "shot")}${people.length ? ` and ${count(people.length, "character")}` : ""}.`);
  };
  const preview = plans[look] ?? [];

  return (
    <>
      <div className="row">
        <h2 className="grow">{script.title || opened.name}</h2>
        <button onClick={() => { show(undefined); setStatus(""); }}>Open another script</button>
      </div>
      <p className="muted">Framing, move and length are guessed with simple rules, not by an AI model. A speech gets the time it takes to say it.</p>
      <div className="row">
        <button onClick={() => choose(usable)}>Choose all</button>
        <button onClick={() => choose([])}>Choose none</button>
        <label className="screenplay-check"><input type="checkbox" checked={withPlace} onChange={(e) => setWithPlace(e.target.checked)} />Name the place in every shot</label>
      </div>
      <div className="screenplay-scenes">
        <table>
          <thead><tr><th>Use</th><th>Scene</th><th>Shots</th><th>Length</th></tr></thead>
          <tbody>
            {scenes.map((scene, i) => {
              const plan = plans[i]!;
              return (
                <tr key={i}>
                  <td><input type="checkbox" aria-label={`Use scene ${scene.number}, ${scene.heading || "Opening"}`} checked={chosen.has(i)} disabled={!plan.length} onChange={() => toggle(i)} /></td>
                  <td><button className="screenplay-scene" aria-pressed={look === i} onClick={() => setLook(i)}>{scene.number}. {scene.heading || "Opening"}</button>{onBoard(scene, project.shots) && <span className="muted"> On the board</span>}</td>
                  <td>{plan.length}</td>
                  <td>{clock(plan.reduce((sum, s) => sum + s.durationSec, 0))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {preview.length > 0 && (
        <table aria-label={`Shots of scene ${scenes[look]!.number}`}>
          <thead><tr><th>Shot</th><th>Seconds</th><th>Move</th><th>Action</th></tr></thead>
          <tbody>{preview.map((s, i) => <tr key={i}><td>{s.title}</td><td>{s.durationSec}</td><td>{s.move}</td><td>{s.action}</td></tr>)}</tbody>
        </table>
      )}
      <p>{picked.length} of {count(scenes.length, "scene")}, {count(shots.length, "shot")}, {clock(shots.reduce((sum, s) => sum + s.durationSec, 0))}{people.length > 0 && `. New in the cast: ${people.map((c) => c.name).join(", ")}`}</p>
      <div className="row">
        <button disabled={!shots.length} onClick={() => use(false)}>Add to storyboard</button>
        <button disabled={!shots.length} onClick={() => use(true)}>Replace storyboard</button>
      </div>
      <p role="status">{status}</p>
    </>
  );
}

export default { id: "screenplay", title: "Screenplay", order: 6, Component: Screenplay } satisfies UiModule;
