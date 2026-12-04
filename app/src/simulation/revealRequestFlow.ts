export function revealRequestFlow(control: HTMLButtonElement) {
  const diagram = control.closest(".motion-enabled")?.querySelector("[data-request-flow]");
  if (!diagram) return;

  const { top, bottom } = diagram.getBoundingClientRect();
  const margin = 8;
  const viewportBottom = window.innerHeight - margin;
  const offset = top < margin ? top - margin : Math.min(bottom - viewportBottom, top - margin);
  if (top < margin || offset > 0) window.scrollBy({ top: offset, behavior: "instant" });
}
