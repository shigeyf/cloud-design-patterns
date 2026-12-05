export function revealRequestFlow(control: HTMLButtonElement) {
  const demo = control.closest(".motion-enabled");
  if (!demo) return;

  // Measure the updated layout: a step can add rows above the animated lane.
  requestAnimationFrame(() => {
    if (!demo.isConnected || !demo.classList.contains("motion-enabled")) return;
    const diagrams = Array.from(demo.querySelectorAll("[data-request-flow]"));
    if (diagrams.length === 0) return;

    const margin = 8;
    const viewportBottom = window.innerHeight - margin;
    const bounds = diagrams.map(diagram => diagram.getBoundingClientRect());
    const top = Math.min(...bounds.map(rect => rect.top));
    const bottom = Math.max(...bounds.map(rect => rect.bottom));
    const view = bottom - top <= viewportBottom - margin
      ? { top, bottom }
      : bounds[diagrams.findIndex(diagram => diagram.getAttribute("data-request-flow") === "primary")] ?? bounds[0];
    const offset = view.top < margin ? view.top - margin : Math.min(view.bottom - viewportBottom, view.top - margin);
    if (view.top < margin || offset > 0) window.scrollBy({ top: offset, behavior: "instant" });
  });
}
