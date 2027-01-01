import { useState } from "react";
import { putAsset, useAssetUrl } from "./core/assets.ts";
import { MAX_SHOT_SECONDS, canMerge, canSplit, hasSoloDetails, mergeShots, splitShot } from "./core/shots.ts";
import { newShot, type Project, type Shot } from "./core/model.ts";
import { selectShot, updateProject, updateShot, useProject, useSelectedShot } from "./core/store.ts";

const setShots = (change: (shots: Shot[]) => Shot[]) => updateProject((p: Project) => ({ ...p, shots: change(p.shots) }));

export function moveShot(shots: Shot[], id: string, by: number): Shot[] {
  const from = shots.findIndex((s) => s.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= shots.length) return shots;
  const next = [...shots];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

function Card({ shot, index, selected }: { shot: Shot; index: number; selected: boolean }) {
  const url = useAssetUrl(shot.imageId);
  return (
    <button className={`card${selected ? " selected" : ""}`} aria-pressed={selected} onClick={() => selectShot(shot.id)}>
      {url ? <img src={url} alt="" /> : <span className="noimage">No reference</span>}
      <strong>{String(index + 1).padStart(2, "0")} {shot.title}</strong>
      <span className="muted">{shot.durationSec} s, {shot.framing}, {shot.move}</span>
    </button>
  );
}

/** Keeps what is being typed, so the box can be empty for a moment. The shot only takes lengths from 1 to 60. */
function Seconds({ shot }: { shot: Shot }) {
  const [typed, setTyped] = useState<string>();
  const change = (text: string) => {
    setTyped(text);
    const seconds = Number(text);
    if (seconds >= 1 && seconds <= 60) updateShot(shot.id, { durationSec: seconds });
  };
  return <input type="number" min={1} max={60} value={typed ?? shot.durationSec} onChange={(e) => change(e.target.value)} onBlur={() => setTyped(undefined)} />;
}

export function Storyboard() {
  const project = useProject();
  const shot = useSelectedShot();
  const total = project.shots.reduce((sum, s) => sum + s.durationSec, 0);
  const index = shot ? project.shots.findIndex((s) => s.id === shot.id) : -1;
  const next = index >= 0 ? project.shots[index + 1] : undefined;
  const splittable = canSplit(shot);
  const mergeable = canMerge(shot, next);

  const add = (next: Shot) => {
    setShots((shots) => [...shots, next]);
    selectShot(next.id);
  };
  const attach = async (file: File | undefined) => {
    if (!file || !shot) return;
    try {
      updateShot(shot.id, { imageId: await putAsset(file) });
    } catch {
      alert("Could not store that image in this browser.");
    }
  };
  const split = () => {
    if (!shot || !splittable) return;
    const raw = prompt(
      `Split "${shot.title}" after how many seconds? Enter 1 to ${shot.durationSec - 1}.`,
      String(Math.max(1, Math.floor(shot.durationSec / 2))),
    );
    if (raw === null) return;
    const after = Number(raw);
    try {
      const [first, second] = splitShot(shot, after);
      setShots((shots) => shots.flatMap((s) => (s.id === shot.id ? [first, second] : [s])));
      selectShot(second.id);
    } catch (error) {
      alert((error as Error).message);
    }
  };
  const merge = () => {
    if (!shot || !next || !mergeable) return;
    if (
      hasSoloDetails(next) &&
      !confirm(
        `Merge "${next.title}" into "${shot.title}"? The second shot's reference image, video or module details will be removed from the merged shot.`,
      )
    )
      return;
    const merged = mergeShots(shot, next);
    setShots((shots) => shots.flatMap((s) => (s.id === shot.id ? [merged] : s.id === next.id ? [] : [s])));
    selectShot(merged.id);
  };

  return (
    <section aria-label="Storyboard">
      <div className="row">
        <label>Sequence title<input value={project.title} onChange={(e) => updateProject((p) => ({ ...p, title: e.target.value }))} /></label>
        <label className="grow">Look and light<input value={project.look} onChange={(e) => updateProject((p) => ({ ...p, look: e.target.value }))} /></label>
        <span>{project.shots.length} shots, {total} s</span>
      </div>
      <div className="strip">
        {project.shots.map((s, i) => <Card key={s.id} shot={s} index={i} selected={s.id === shot?.id} />)}
        <button className="card" onClick={() => add(newShot())}>Add shot</button>
      </div>
      {shot && (
        <div className="panel">
          <div className="row">
            <label>Shot title<input value={shot.title} onChange={(e) => updateShot(shot.id, { title: e.target.value })} /></label>
            <label>Seconds<Seconds key={shot.id} shot={shot} /></label>
            <label>Reference image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
          <label>Action<textarea rows={2} value={shot.action} onChange={(e) => updateShot(shot.id, { action: e.target.value })} /></label>
          <div className="row">
            <button onClick={() => setShots((shots) => moveShot(shots, shot.id, -1))}>Move earlier</button>
            <button onClick={() => setShots((shots) => moveShot(shots, shot.id, 1))}>Move later</button>
            <button onClick={() => add({ ...shot, id: newShot().id, title: `${shot.title} copy`, extras: {} })}>Duplicate</button>
            <button onClick={() => confirm(`Delete "${shot.title}"?`) && setShots((shots) => shots.filter((s) => s.id !== shot.id))}>Delete shot</button>
            <button disabled={!splittable} title={splittable ? "Split this shot into two" : "Split needs a shot of at least 2 seconds"} onClick={split}>Split</button>
            <button disabled={!mergeable} title={!next ? "Merge needs a following shot" : !mergeable ? `A merged shot must be ${MAX_SHOT_SECONDS} seconds or less` : "Merge with the next shot"} onClick={merge}>Merge with next</button>
          </div>
          {!splittable && <p className="muted">Split needs a shot of at least 2 seconds.</p>}
          {!next && <p className="muted">Merge needs a following shot.</p>}
          {next && !mergeable && <p className="muted">A merged shot must be {MAX_SHOT_SECONDS} seconds or less.</p>}
        </div>
      )}
    </section>
  );
}
