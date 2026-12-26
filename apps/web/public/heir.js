// Plain browser script. No crypto and no secrets here: it only calls the local companion's API.
const token = document.body.dataset.token;
const $ = (id) => document.getElementById(id);
const show = (id, on = true) => ($(id).hidden = !on);

async function api(method, path, body) {
  const r = await fetch(path, { method, headers: { "x-heirline-token": token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
}

/** Start a job and stream its lines into `out` until it ends. */
async function job(path, body, out) {
  out.textContent = "running...";
  const { jobId } = await api("POST", path, body);
  for (;;) {
    const j = await api("GET", `/api/job/${jobId}`);
    out.textContent = j.lines.join("\n") + (j.error ? `\nERROR: ${j.error}` : "");
    if (j.done) return j;
    await new Promise((r) => setTimeout(r, 300));
  }
}

let status = null;
let fetchedAt = 0;
const fmtLeft = (secs) => {
  if (secs <= 0) return "now";
  const m = Math.floor(secs / 60);
  return m >= 120 ? `${Math.floor(m / 60)} h ${m % 60} min` : m >= 2 ? `${m} min ${secs % 60} s` : `${secs} s`;
};

async function refresh() {
  status = await api("GET", "/api/heir/status");
  fetchedAt = Date.now();
  $("labels").textContent = status.labels.join("  |  ");
  const ready = status.unlocked;
  show("accept", ready && !status.hasKey);
  show("backup", ready && status.hasKey);
  show("shards", ready && status.hasKey);
  $("backup-state").textContent = status.backupVerified ? "Backup confirmed." : "Backup not confirmed yet.";
  render();
}

function render() {
  if (!status) return;
  const now = status.now + Math.floor((Date.now() - fetchedAt) / 1000);
  const rows = [];
  const mine = [];
  for (const s of status.shards) {
    const tr = document.createElement("tr");
    const cells = [String(s.index), s.address];
    let when = "";
    let action = null;
    if (s.phase === "waiting") when = `claim possible in ${fmtLeft(s.claimableAt - now)}`;
    if (s.phase === "claimable") {
      when = "claim is possible now";
      action = ["Open claim", () => job("/api/heir/claim", { action: "open", shard: s.address }, $("claim-out")).then(refresh)];
    }
    if (s.phase === "claiming") {
      const left = s.finishableAt - now;
      when = left > 0 ? `grace ends in ${fmtLeft(left)} (the owner can still cancel)` : "grace is over";
      if (left <= 0) action = ["Finish claim", () => job("/api/heir/claim", { action: "finish", shard: s.address }, $("claim-out")).then(refresh)];
    }
    if (s.phase === "yours") {
      when = `you control this shard${s.balance !== undefined ? `, balance ${(Number(s.balance) / 1e7).toFixed(7)} XLM` : ""}`;
      mine.push(s.address);
    }
    const status_ = { waiting: "waiting", claimable: "claimable", claiming: "claim open", yours: "yours", unknown: "unknown" }[s.phase];
    for (const t of [...cells, status_, when]) {
      const td = document.createElement("td");
      td.textContent = t;
      tr.append(td);
    }
    const td = document.createElement("td");
    if (action) {
      const b = document.createElement("button");
      b.textContent = action[0];
      b.onclick = action[1];
      td.append(b);
    }
    tr.append(td);
    rows.push(tr);
  }
  $("shard-rows").replaceChildren(...rows);
  show("use", mine.length > 0);
  const sel = $("use-shard");
  if (sel.options.length !== mine.length) sel.replaceChildren(...mine.map((a) => Object.assign(document.createElement("option"), { value: a, textContent: a })));
}

$("unlock-btn").onclick = async () => {
  try {
    await api("POST", "/api/unlock", { passphrase: $("pass").value });
    $("unlock-msg").textContent = "Unlocked.";
    await refresh();
  } catch (e) { $("unlock-msg").textContent = e.message; }
};
$("accept-btn").onclick = () => job("/api/heir/accept", { link: $("link").value.trim() }, $("accept-out")).then(refresh).catch((e) => ($("accept-out").textContent = e.message));

$("show-words-btn").onclick = async () => {
  try { $("words-out").textContent = (await api("POST", "/api/heir/backup", {})).words; }
  catch (e) { $("words-out").textContent = e.message; }
};
$("challenge-btn").onclick = async () => {
  const { positions } = await api("POST", "/api/heir/backup-challenge", {});
  const box = $("challenge-box");
  box.replaceChildren(...positions.map((p) => {
    const l = document.createElement("label");
    l.textContent = `Word number ${p} `;
    const i = document.createElement("input");
    i.dataset.pos = String(p);
    i.className = "challenge-word";
    l.append(i);
    return l;
  }), Object.assign(document.createElement("button"), {
    id: "challenge-submit", textContent: "Confirm",
    onclick: async () => {
      const answers = {};
      for (const i of box.querySelectorAll("input")) answers[i.dataset.pos] = i.value;
      const r = await api("POST", "/api/heir/backup-check", { answers });
      $("challenge-msg").textContent = r.ok ? "Backup confirmed." : "Those words do not match. Look at your paper copy and try again.";
      await refresh();
    },
  }));
};

$("find-btn").onclick = () => job("/api/heir/find", {}, $("find-out")).then(refresh).catch((e) => ($("find-out").textContent = e.message));
$("pkg-btn").onclick = async () => {
  try { await api("POST", "/api/heir/package", { text: $("pkg-text").value }); $("find-out").textContent = "Package saved."; await refresh(); }
  catch (e) { $("find-out").textContent = e.message; }
};
$("spend-btn").onclick = () => job("/api/heir/spend", { shard: $("use-shard").value, to: $("to").value.trim(), amountXlm: $("amount").value.trim() }, $("use-out")).then(refresh).catch((e) => ($("use-out").textContent = e.message));
$("setheir-btn").onclick = () => job("/api/heir/set-heir", { shard: $("use-shard").value, commit: $("commit").value.trim() }, $("use-out")).then(refresh).catch((e) => ($("use-out").textContent = e.message));

refresh().catch((e) => ($("labels").textContent = `cannot reach the local program: ${e.message}`));
setInterval(() => refresh().catch(() => {}), 2000);
setInterval(render, 1000);

window.heirlinePasskey?.mount({ role: "heir", token, getPassphrase: () => $("pass").value, onUnlocked: async () => { $("unlock-msg").textContent = "Unlocked."; await refresh(); } });
