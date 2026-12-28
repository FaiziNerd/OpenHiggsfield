import { canvasStage } from './stage-canvas.ts';
import { standIns, type Model } from './stand-ins.ts';

type Axis = readonly [number, number, number];
export interface View { eye: Axis; forward: Axis; right: Axis; up: Axis; halfWidth: number; halfHeight: number }

const vertex = `#version 300 es
layout(location=0) in vec4 point;
uniform vec3 eye, forward, rightAxis, upAxis;
uniform vec2 frame;
uniform bool shadow;
out vec3 world;
out float shade;
void main() {
  world = point.xyz;
  if (shadow) world = vec3(world.x + world.y * .55, .001, world.z - world.y * .45);
  shade = point.w;
  vec3 d = world - eye;
  float z = dot(d, forward);
  // Perspective with a 3 cm near plane and infinite far plane.
  gl_Position = vec4(vec2(dot(d,rightAxis), dot(d,upAxis)) / frame, z - .06, z);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 world;
in float shade;
uniform vec3 eye;
uniform bool shadow;
out vec4 colour;
void main() {
  vec3 n = normalize(cross(dFdx(world), dFdy(world)));
  vec3 light = normalize(vec3(-.55, 1., .45));
  float value = shade * (.49 + .46 * max(0., dot(n, light)) + .09 * n.y);
  if (shade == 0. || shadow) {
    vec2 size = max(fwidth(world.xz), vec2(.00001));
    vec2 cell = abs(fract(world.xz + .5) - .5) / size;
    float grid = (1. - smoothstep(.0, 1., min(cell.x, cell.y))) * (1. - smoothstep(.04,.3,max(size.x,size.y)));
    value = (.49 - grid * .15) * (shadow ? .7 : 1.);
  }
  vec3 grey = vec3(value) + vec3(-.014, 0., .016);
  colour = vec4(mix(grey, vec3(.68,.70,.72), smoothstep(5., 55., length(world-eye))), 1.);
}`;
const floor = new Float32Array([-160, 0, -160, 0, 160, 0, -160, 0, -160, 0, 160, 0, 160, 0, 160, 0]);

/** The preview, PNG and movie all use this canvas. Guides are separate DOM overlays. */
export function openStage(canvas: HTMLCanvasElement) {
  if (typeof WebGL2RenderingContext === 'undefined') return canvasStage(canvas);
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true });
  if (!gl) return canvasStage(canvas);
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type); if (!shader) { gl.deleteProgram(program); return null; }
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader); gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.enableVertexAttribArray(0);
  const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const eye = at('eye'); const forward = at('forward'); const right = at('rightAxis'); const up = at('upAxis'); const frame = at('frame'); const shadow = at('shadow');
  let previous: Model[] | undefined; let count = 0;
  return {
    draw(items: Model[], view: View) {
      if (gl.isContextLost()) throw new Error('3D stopped. Reopen the stage.');
      if (previous !== items) {
        const mesh = standIns(items); count = mesh.length / 4;
        gl.bufferData(gl.ARRAY_BUFFER, floor.byteLength + mesh.byteLength, gl.STATIC_DRAW);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, floor); if (count) gl.bufferSubData(gl.ARRAY_BUFFER, floor.byteLength, mesh);
        previous = items;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.68, 0.7, 0.72, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(eye, ...view.eye); gl.uniform3f(forward, ...view.forward); gl.uniform3f(right, ...view.right); gl.uniform3f(up, ...view.up);
      gl.uniform2f(frame, view.halfWidth, view.halfHeight);
      gl.uniform1i(shadow, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.uniform1i(shadow, 1); gl.drawArrays(gl.TRIANGLES, 4, count);
      gl.uniform1i(shadow, 0); gl.drawArrays(gl.TRIANGLES, 4, count);
    },
    close() { gl.deleteBuffer(buffer); gl.useProgram(null); gl.deleteProgram(program); },
  };
}
