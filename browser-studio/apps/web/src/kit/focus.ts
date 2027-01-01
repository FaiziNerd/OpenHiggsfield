/** Moves keyboard focus once an update has removed or disabled the focused control.
 * React may commit after the next frame, so look again for up to half a second.
 * Stops as soon as the person moves to another control. */
export function keepFocus(find: () => Element | null | undefined) {
  const from = document.activeElement;
  let frames = 30;
  const look = () => {
    const active = document.activeElement;
    const lost = !active || active === document.body || active.matches(':disabled');
    if (!lost && active !== from) return;
    const next = lost && find();
    if (next instanceof HTMLElement && next.isConnected && !next.matches(':disabled')) next.focus();
    else if (--frames) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
