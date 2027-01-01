import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Project, Shot } from "../../core/model.ts";
import { selectShot, updateProject, useProject, useSelectedShot } from "../../core/store.ts";
import type { UiModule } from "../../modules.ts";
import { lampColour, renderHead } from "./head.ts";
import { cutNotes, describe, LIMITS, lineState, MAX_LIGHTS, measure, ownsRig, patchShot, PRESETS, readView, rigAt, saveRig, turn, writeLines, type Light, type Rig, type View } from "./rig.ts";
import "./light.css";

/** `wait` holds back small pictures in milliseconds, so a long board does not slow a drag. */
function Head({ rig, view, width, height, label, wait = 0 }: { rig: Rig; view: View; width: number; height: number; label: string; wait?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify([rig, view, width, height]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const context = canvas.current?.getContext("2d");
      context?.putImageData(new ImageData(renderHead(rig, view, width, height), width, height), 0, 0);
    }, wait);
    return () => clearTimeout(timer);
  }, [key]);
  return <canvas ref={canvas} width={width} height={height} role="img" aria-label={label} />;
}

const swatch = (kelvin: number) => {
  const colour = lampColour(kelvin);
  const top = Math.max(...colour);
  return `rgb(${colour.map((n) => Math.round(255 * (n / top) ** (1 / 2.2))).join(" ")})`;
};
const spot = (bearing: number, radius: number) => {
  const a = (bearing * Math.PI) / 180;
  return { x: 110 + radius * Math.sin(a), y: 110 + radius * Math.cos(a) };
};

function Map({ rig, view, picked, pick, moveLight, moveCamera }: { rig: Rig; view: View; picked: number; pick: (i: number) => void; moveLight: (i: number, bearing: number) => void; moveCamera: (bearing: number) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [held, hold] = useState<number | "camera" | null>(null);
  const drag = (event: PointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (held === null || !box?.width) return;
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) < 8) return;
    const bearing = Math.round((Math.atan2(x, y) * 180) / Math.PI);
    if (held === "camera") moveCamera(bearing);
    else moveLight(held, bearing);
  };
  const grab = (what: number | "camera") => (event: PointerEvent) => {
    event.preventDefault();
    svg.current?.setPointerCapture?.(event.pointerId);
    if (what !== "camera") pick(what);
    hold(what);
  };
  const camera = spot(view.camera, 62);
  const nose = spot(view.facing, 20);
  return (
    <svg ref={svg} viewBox="0 0 220 220" role="img" aria-label="Set seen from above" onPointerMove={drag} onPointerUp={() => hold(null)} onPointerCancel={() => hold(null)}>
      <rect width="220" height="220" rx="10" fill="#12141b" />
      <circle cx="110" cy="110" r="90" fill="none" stroke="#343746" />
      <circle cx="110" cy="110" r="62" fill="none" stroke="#343746" strokeDasharray="3 4" />
      {rig.lights.map((l, i) => {
        const at = spot(l.bearing, 90);
        return <line key={i} x1={at.x} y1={at.y} x2="110" y2="110" stroke={swatch(l.kelvin)} strokeOpacity={0.25 + (0.6 * (l.stops + 6)) / 8} strokeWidth={i === picked ? 3 : 1.5} />;
      })}
      <circle cx={nose.x} cy={nose.y} r="4" fill="#d8b8a4" />
      <circle cx="110" cy="110" r="15" fill="#d8b8a4" />
      <g className="light-grab" transform={`translate(${camera.x} ${camera.y}) rotate(${-view.camera})`} onPointerDown={grab("camera")}>
        <circle r="16" fill="transparent" />
        <path d="M-9 -2h18v12h-18zM-5 -2l-3 -8h16l-3 8z" fill="#8f9cff" />
      </g>
      {rig.lights.map((l, i) => {
        const at = spot(l.bearing, 90);
        return (
          <g key={i} className="light-grab" onPointerDown={grab(i)}>
            <circle cx={at.x} cy={at.y} r="12" fill={swatch(l.kelvin)} stroke={i === picked ? "#8f9cff" : "#12141b"} strokeWidth="3" />
            <text x={at.x} y={at.y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#12141b">{i + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Slider({ label, unit, value, range, step = 1, onChange }: { label: string; unit: string; value: number; range: readonly [number, number]; step?: number; onChange: (n: number) => void }) {
  return (
    <label>
      <span>{label} <b>{value}{unit}</b></span>
      <input type="range" aria-label={label} aria-valuetext={`${value}${unit}`} min={range[0]} max={range[1]} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Planner({ project, shot }: { project: Project; shot: Shot }) {
  const [picked, pick] = useState(0);
  const [status, say] = useState("");
  const index = project.shots.findIndex((s) => s.id === shot.id);
  const { rig, owner } = rigAt(project, index);
  const view = readView(shot);
  const active = Math.min(picked, rig.lights.length - 1);
  const current = rig.lights[active];
  const reading = measure(rig, view.camera);

  const change = (next: Project | ((p: Project) => Project)) => {
    say("");
    updateProject(typeof next === "function" ? next : () => next);
  };
  const setRig = (next: Rig) => change((p) => saveRig(p, index, next));
  const setLight = (i: number, patch: Partial<Light>) => setRig({ ...rig, lights: rig.lights.map((l, n) => (n === i ? { ...l, ...patch } : l)) });
  const setView = (patch: Partial<View>) => change((p) => patchShot(p, shot.id, { ...view, ...patch }));
  const write = (ids: string[]) => {
    change((p) => writeLines(p, ids));
    say(ids.length === 1 ? `Light added to the action of ${shot.title}.` : `Light added to the action of ${ids.length} shots.`);
  };
  const start = owner ? `shot ${project.shots.findIndex((s) => s.id === owner) + 1}` : "the start of the project";

  return (
    <div className="light-tool">
      <header>
        <h2>Light plan</h2>
        <p className="muted">Place the lights once. Each shot sees them from its own camera.</p>
      </header>
      <div className="light-grid">
        <div>
          <Head rig={rig} view={view} width={300} height={254} label={`Clay head lit for ${shot.title}`} />
          <p className="muted">
            {Math.abs(reading.left) < 0.3 ? "Even across the frame" : `Frame ${reading.left > 0 ? "left" : "right"} is ${Math.abs(reading.left).toFixed(1)} stops brighter`}. Exposure stays fixed between shots.
          </p>
          <Slider label="Camera bearing" unit="°" value={view.camera} range={LIMITS.bearing} onChange={(camera) => setView({ camera })} />
          <Slider label="Subject faces" unit="°" value={view.facing} range={LIMITS.bearing} onChange={(facing) => setView({ facing })} />
        </div>
        <div>
          <Map rig={rig} view={view} picked={active} pick={pick} moveLight={(i, bearing) => setLight(i, { bearing })} moveCamera={(camera) => setView({ camera })} />
          <p className="muted">Drag a light or the camera. The front of the set is at the bottom, at 0°.</p>
          <Slider label="Ambient" unit={Math.abs(rig.ambient) === 1 ? " stop" : " stops"} value={rig.ambient} range={LIMITS.ambient} step={0.5} onChange={(ambient) => setRig({ ...rig, ambient })} />
        </div>
        <div>
          <div className="row">
            {rig.lights.map((l, i) => <button key={i} aria-pressed={i === active} onClick={() => pick(i)}>{i + 1} {l.name || "Light"}</button>)}
            <button disabled={rig.lights.length >= MAX_LIGHTS} onClick={() => {
              setRig({ ...rig, lights: [...rig.lights, { name: `Light ${rig.lights.length + 1}`, bearing: turn(view.camera + 45), height: 25, stops: -1, kelvin: 5600 }] });
              pick(rig.lights.length);
            }}>Add light</button>
          </div>
          {current && (
            <>
              <label>Light name<input value={current.name} maxLength={60} onChange={(e) => setLight(active, { name: e.target.value })} /></label>
              <Slider label="Bearing" unit="°" value={current.bearing} range={LIMITS.bearing} onChange={(bearing) => setLight(active, { bearing })} />
              <Slider label="Height" unit="°" value={current.height} range={LIMITS.height} onChange={(height) => setLight(active, { height })} />
              <Slider label="Brightness" unit={Math.abs(current.stops) === 1 ? " stop" : " stops"} value={current.stops} range={LIMITS.stops} step={0.5} onChange={(stops) => setLight(active, { stops })} />
              <Slider label="Colour" unit=" K" value={current.kelvin} range={LIMITS.kelvin} step={100} onChange={(kelvin) => setLight(active, { kelvin })} />
              <button onClick={() => setRig({ ...rig, lights: rig.lights.filter((_, i) => i !== active) })}>Remove light</button>
            </>
          )}
        </div>
      </div>
      <div className="row">
        <label>Replace setup with
          <select value="" onChange={(e) => { const next = PRESETS[e.target.value]; if (next) { setRig(next); pick(0); } }}>
            <option value="">Choose a starting point</option>
            {Object.keys(PRESETS).map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        {ownsRig(shot)
          ? <button onClick={() => change((p) => patchShot(p, shot.id, { rig: undefined }))}>Use the earlier setup</button>
          : <button onClick={() => change((p) => patchShot(p, shot.id, { rig }))}>Start a new setup at this shot</button>}
        <span className="muted">This setup began at {start}. Changes apply to every shot that uses it.</span>
      </div>
      <blockquote>{describe(rig, view)}</blockquote>
      <div className="row">
        <button onClick={() => write([shot.id])}>Add to this action</button>
        <button onClick={() => write(project.shots.map((s) => s.id))}>Add to all {project.shots.length} actions</button>
        <span role="status">{status}</span>
      </div>
      <h3>Across the cuts</h3>
      <ol className="light-cuts">
        {project.shots.map((s, i) => {
          const notes = cutNotes(project, i);
          const state = lineState(project, i);
          return (
            <li key={s.id}>
              <button aria-pressed={s.id === shot.id} onClick={() => selectShot(s.id)}>
                <Head rig={rigAt(project, i).rig} view={readView(s)} wait={150} width={130} height={110} label={`Light in shot ${i + 1}`} />
                <strong>{i + 1} {s.title}</strong>
              </button>
              {notes.length === 0 && i > 0 && <p className="muted">Light holds across the cut.</p>}
              {notes.map((n) => <p key={n.text} className={n.warn ? "light-warn" : "muted"}>{n.text}</p>)}
              {state !== "none" && <p className={state === "old" ? "light-warn" : "muted"}>{state === "old" ? "The action has an older light line. Add it again to update." : "In the action."}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function LightPlan() {
  const project = useProject();
  const shot = useSelectedShot();
  return shot ? <Planner key={shot.id} project={project} shot={shot} /> : <p>Select a shot to plan its light.</p>;
}

export default { id: "light", title: "Light plan", order: 46, Component: LightPlan } satisfies UiModule;
