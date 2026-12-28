// Landing page only: the lantern button and the sample timeline. No data leaves the page and no API is called except the labels line.
const $ = (id) => document.getElementById(id);

// Labels bar: same honest mode label as the app (MOCK / testnet).
fetch("/api/labels").then((r) => r.json()).then((j) => ($("labels").textContent = j.labels.join("  |  "))).catch(() => ($("labels").textContent = "Hackathon prototype. Unaudited."));

// Lantern: pressing the button resets the sample clock and makes the light flare once.
let since = 9;
const paintSince = () => ($("since").textContent = since === 0 ? "Last check-in: just now" : `Last check-in: ${since} day${since === 1 ? "" : "s"} ago`);
$("still").onclick = () => {
  since = 0; paintSince();
  const l = document.querySelector(".lantern");
  l.classList.add("flare"); setTimeout(() => l.classList.remove("flare"), 900);
};
paintSince();

// Sample plan: heirs wait 60 days, then a 14 day grace period.
const WAIT = 60, GRACE = 14;
const days = $("days");
const x = (d) => (d < WAIT ? 90 : d < WAIT + GRACE ? 90 + ((d - WAIT) / GRACE) * 460 : 550);
function stage() {
  const d = Number(days.value);
  $("day").textContent = d;
  $("spot").setAttribute("cx", x(d));
  $("spot-halo").setAttribute("cx", x(d));
  $("spot-halo").setAttribute("opacity", d < WAIT ? String(0.45 - (d / WAIT) * 0.3) : "0.4");
  const cancel = $("cancel");
  cancel.hidden = !(d >= WAIT && d < WAIT + GRACE);
  if (d < WAIT) {
    $("stage-title").textContent = d === 0 ? "You just checked in" : "You are quiet, nothing can happen yet";
    $("stage-text").textContent = `Your heirs cannot open a claim before day ${WAIT}. ${WAIT - d} days to go. One check-in from you starts the count again.`;
  } else if (d < WAIT + GRACE) {
    $("stage-title").textContent = "A claim is open";
    $("stage-text").textContent = `Your heir asked to take over. The grace period ends on day ${WAIT + GRACE}, so you have ${WAIT + GRACE - d} days to say you are still here.`;
  } else {
    $("stage-title").textContent = "Control moved to your heir";
    $("stage-text").textContent = "The vault now answers to your heir's key. The money did not move; only the key that controls it did.";
  }
}
days.addEventListener("input", stage);
$("cancel").onclick = () => { days.value = 0; stage(); };
stage();
