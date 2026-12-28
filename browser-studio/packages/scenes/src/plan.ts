interface Point { x: number; z: number }
interface Plan { radius: number; path: Point[]; objects: (Point & { angle: number; width: number; depth: number; round: boolean })[] }

/** Square overhead plot. Draw in metres, but keep labels legible as the stage grows. */
export function drawPlan(g: CanvasRenderingContext2D, { radius, path, objects }: Plan, cone: Point[], camera: Point & { yaw: number }, selected: number) {
  const k = g.canvas.width / (radius * 2); const px = radius / 165;
  g.save(); g.scale(k, k); g.translate(radius, radius); g.clearRect(-radius, -radius, 2 * radius, 2 * radius);
  const line = (points: Point[]) => { g.beginPath(); for (const p of points) g.lineTo(p.x, p.z); };
  for (let i = -radius; i <= radius; i++) {
    g.strokeStyle = i === 0 ? '#52565d' : '#303339'; g.lineWidth = px;
    g.beginPath(); g.moveTo(i, -radius); g.lineTo(i, radius); g.moveTo(-radius, i); g.lineTo(radius, i); g.stroke();
  }
  line(cone); g.closePath(); g.fillStyle = '#92bcff22'; g.fill(); g.strokeStyle = '#92bcff99'; g.stroke();
  g.setLineDash([px * 3, px * 3]); g.lineWidth = px * 2; line(path); g.strokeStyle = '#92bcff'; g.stroke(); g.setLineDash([]);
  const dot = (r: number, colour: string) => { g.beginPath(); g.arc(0, 0, r, 0, 2 * Math.PI); g.fillStyle = colour; g.fill(); };
  g.font = 'bold ' + (11 * px) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  objects.forEach((o, i) => {
    g.save(); g.translate(o.x, o.z); g.rotate(-o.angle);
    const colour = i === selected ? '#d1fe17' : '#c1c6ce';
    g.beginPath();
    if (o.round) g.ellipse(0, 0, o.width / 2, o.depth / 2, 0, 0, 2 * Math.PI);
    else g.rect(-o.width / 2, -o.depth / 2, o.width, o.depth);
    g.fillStyle = colour + '45'; g.fill(); g.strokeStyle = colour; g.lineWidth = 1.3 * px; g.stroke();
    const front = Math.max(10 * px, o.depth / 2);
    g.beginPath(); g.moveTo(-4 * px, front); g.lineTo(0, front + 5 * px); g.lineTo(4 * px, front); g.fillStyle = colour; g.fill();
    g.rotate(o.angle); dot(9 * px, colour); g.fillStyle = '#16181b'; g.fillText(String(i + 1), 0, 0, 16 * px); g.restore();
  });
  g.translate(camera.x, camera.z); g.rotate(camera.yaw * Math.PI / 180); g.scale(px, px);
  g.fillStyle = '#92bcff'; g.fillRect(-9, -5, 18, 12);
  g.beginPath(); g.moveTo(-7, -13); g.lineTo(7, -13); g.lineTo(3, -6); g.lineTo(-3, -6); g.fill(); g.restore();
}
