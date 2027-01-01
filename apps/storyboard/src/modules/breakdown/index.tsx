import { useMemo, useState } from "react";
import { selectShot, updateProject, useProject } from "../../core/store.ts";
import type { UiModule } from "../../modules.ts";
import { breakdown } from "./breakdown.ts";
import { mergeRebuild } from "./rebuild.ts";

function Breakdown() {
  const project = useProject();
  const { characters } = project;
  const [scene, setScene] = useState("");
  const shots = useMemo(() => breakdown(scene, characters), [scene, characters]);
  const preview = useMemo(() => mergeRebuild(project.shots, shots), [project.shots, shots]);
  const plural = (count: number, word: string) => count + " " + word + (count === 1 ? "" : "s");
  const add = () => {
    updateProject((p) => ({ ...p, shots: [...p.shots, ...shots] }));
    selectShot(shots[0]!.id);
    setScene("");
  };
  const replace = () => {
    const summary =
      `Keep ${plural(preview.kept, "edited shot")}, add ${plural(preview.added, "new shot")} and remove ${plural(preview.removed, "old shot")}.`;
    if (!confirm(`Replace the storyboard? ${summary}`)) return;
    let first = "";
    updateProject((p) => {
      const result = mergeRebuild(p.shots, shots);
      first = result.shots[0]?.id ?? "";
      return { ...p, shots: result.shots };
    });
    selectShot(first || shots[0]!.id);
    setScene("");
  };
  return (
    <>
      <h2>Start from a written scene</h2>
      <p className="muted">One sentence becomes one shot. Framing, move and length are guessed from the words with simple English rules, not by an AI model. Edit them afterwards.</p>
      <label>Scene<textarea rows={5} value={scene} onChange={(e) => setScene(e.target.value)} placeholder="A courier runs across the empty street. Her phone buzzes. She stares at the message." /></label>
      {shots.length > 0 && (
        <table>
          <thead><tr><th>Shot</th><th>Seconds</th><th>Camera</th><th>Action</th></tr></thead>
          <tbody>
            {shots.map((s, i) => <tr key={i}><td>{i + 1}</td><td>{s.durationSec}</td><td>{s.framing}, {s.move}</td><td>{s.action}</td></tr>)}
          </tbody>
        </table>
      )}
      {shots.length > 0 && project.shots.length > 0 && (
        <p className="muted" role="status">
          Replacing keeps {plural(preview.kept, "edited shot")}, adds {plural(preview.added, "new shot")} and removes {plural(preview.removed, "old shot")}. A changed sentence counts as a new shot.
        </p>
      )}
      <div className="row">
        <button disabled={!shots.length} onClick={add}>Add to storyboard</button>
        <button disabled={!shots.length} onClick={replace}>Replace storyboard</button>
      </div>
    </>
  );
}

export default { id: "breakdown", title: "Scene to shots", order: 5, Component: Breakdown } satisfies UiModule;
