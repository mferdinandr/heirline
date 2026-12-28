// Marks the step bar from which sections are showing. Pure display: it changes no data and calls no API.
const bar = document.getElementById("steps");
if (bar) {
  const items = [...bar.querySelectorAll("li")];
  const paint = () => {
    const open = items.map((li) => { const s = document.getElementById(li.dataset.for); return !!s && !s.hidden; });
    const last = open.lastIndexOf(true);
    items.forEach((li, i) => { li.className = i === last ? "current" : open[i] ? "done" : ""; });
  };
  new MutationObserver(paint).observe(document.querySelector("main"), { attributes: true, attributeFilter: ["hidden"], subtree: true });
  paint();
}
