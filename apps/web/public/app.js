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

/** Start a command and stream its lines into `out` until it ends. Resolves with the job. */
async function run(argv, out) {
  out.textContent = "running...";
  const { jobId } = await api("POST", "/api/cmd", { argv });
  for (;;) {
    const j = await api("GET", `/api/job/${jobId}`);
    out.textContent = j.lines.join("\n") + (j.error ? `\nERROR: ${j.error}` : "");
    if (j.done) return j;
    await new Promise((r) => setTimeout(r, 400));
    await refresh();
  }
}

let status = null;
const fmt = (sec) => new Date(sec * 1000).toLocaleString();

async function refresh() {
  status = await api("GET", "/api/status");
  const labels = [...status.labels];
  if ($("demo").checked && !labels.some((l) => l.includes("DEMO"))) labels.push("DEMO timers (short on purpose)");
  $("labels").textContent = labels.join("  |  ");
  const unlocked = status.unlocked;
  $("init-btn").hidden = status.hasKey;
  $("unlock-btn").hidden = !status.hasKey;
  for (const id of ["wizard", "backup"]) show(id, unlocked && status.hasKey);
  const plan = status.plan;
  show("invites", unlocked && !!plan);
  show("fund", unlocked && !!plan);
  show("dash", unlocked && !!plan);
  show("edits", unlocked && !!plan);
  if (!plan) return;

  const inviteList = $("invite-list");
  inviteList.replaceChildren(...plan.heirs.map((h) => {
    const b = document.createElement("button");
    const open = h.shards.filter((s) => !s.commitmentHex).length;
    b.textContent = `Create invite link for ${h.id} (${open} shard(s) waiting)`;
    b.disabled = open === 0;
    b.onclick = () => run(["invite", "--heir", h.id], $("invite-out")).then(refresh).catch((e) => ($("invite-out").textContent = e.message));
    return b;
  }));

  const rows = [];
  const dash = [];
  let due = Infinity;
  for (const h of plan.heirs) {
    for (const s of h.shards) {
      const tr = document.createElement("tr");
      for (const t of [h.id, s.address ?? "(not created yet)", s.fundedTx ? "funded" : s.address ? "pending" : "waiting for heir"]) {
        const td = document.createElement("td");
        td.textContent = t;
        tr.append(td);
      }
      rows.push(tr);
      const st = s.address && status.shards[s.address];
      if (st) {
        due = Math.min(due, st.lastSeen + st.period);
        const d = document.createElement("tr");
        for (const t of [s.address, fmt(st.lastSeen), fmt(st.lastSeen + st.period)]) {
          const td = document.createElement("td");
          td.textContent = t;
          d.append(td);
        }
        dash.push(d);
      }
    }
  }
  $("fund-rows").replaceChildren(...rows);
  $("dash-rows").replaceChildren(...dash);
  $("due").textContent = Number.isFinite(due) ? `Next check-in due: ${fmt(due)}${plan.demo ? " (DEMO timers)" : ""}` : "No shard is live yet.";
}

$("unlock-btn").onclick = async () => {
  try {
    await api("POST", "/api/unlock", { passphrase: $("pass").value });
    $("unlock-msg").textContent = "Unlocked.";
    await refresh();
  } catch (e) { $("unlock-msg").textContent = e.message; }
};
$("init-btn").onclick = async () => {
  try {
    await api("POST", "/api/unlock", { passphrase: $("pass").value });
    await run(["keys", "init"], $("unlock-msg"));
    await refresh();
  } catch (e) { $("unlock-msg").textContent = e.message; }
};

const planArgs = () => {
  const a = ["plan", "create", "--total", $("total").value, "--heirs", $("heirs").value];
  if ($("denoms").value) a.push("--denominations", $("denoms").value);
  if ($("demo").checked) a.push("--demo");
  return a;
};
let previewed = false;
$("preview-btn").onclick = async () => {
  try {
    await run(planArgs(), $("preview-out"));
    previewed = true;
    $("save-btn").disabled = !$("confirm-plan").checked;
  } catch (e) { $("preview-out").textContent = e.message; }
};
$("confirm-plan").onchange = () => ($("save-btn").disabled = !(previewed && $("confirm-plan").checked));
for (const id of ["total", "heirs", "denoms", "demo"]) $(id).onchange = () => { previewed = false; $("save-btn").disabled = true; refresh(); };
$("save-btn").onclick = async () => {
  try {
    await run([...planArgs(), "--yes"], $("preview-out"));
    await refresh();
  } catch (e) { $("preview-out").textContent = e.message; }
};

$("confirm-collect").onchange = () => ($("collect-btn").disabled = !$("confirm-collect").checked);
$("collect-btn").onclick = () => run(["invite", "collect", "--yes"], $("collect-out")).then(refresh).catch((e) => ($("collect-out").textContent = e.message));

$("confirm-fund").onchange = () => ($("fund-btn").disabled = !$("confirm-fund").checked);
$("fund-btn").onclick = async () => {
  const tmp = document.createElement("pre");
  try {
    const j = await run(["fund", "--yes"], tmp);
    const left = j.lines.filter((l) => l.includes("Pool balance left")).pop();
    $("pool-left").textContent = left ? left.slice(left.indexOf("Pool balance left")) : "Pool balance left: unknown";
    if (j.error) $("pool-left").textContent = `ERROR: ${j.error}`;
    await refresh();
  } catch (e) { $("pool-left").textContent = e.message; }
};
// keep the pool figure visible while funding runs
setInterval(() => {}, 60000);

$("checkin-btn").onclick = () => run(["check-in"], $("checkin-out")).then(refresh).catch((e) => ($("checkin-out").textContent = e.message));

$("e-change-btn").onclick = () => run(["split", "change", "--from", $("e-from").value, "--to", $("e-to").value, "--count", $("e-count").value], $("edit-out")).then(refresh).catch((e) => ($("edit-out").textContent = e.message));
$("e-add-btn").onclick = () => run(["shards", "add", "--heir", $("e-add-heir").value, "--count", $("e-add-count").value], $("edit-out")).then(refresh).catch((e) => ($("edit-out").textContent = e.message));

$("backup-btn").onclick = async () => {
  try { $("backup-out").textContent = (await api("POST", "/api/backup", {})).words; }
  catch (e) { $("backup-out").textContent = e.message; }
};

refresh().catch((e) => ($("labels").textContent = `cannot reach the local program: ${e.message}`));
setInterval(() => refresh().catch(() => {}), 5000);

window.heirlinePasskey?.mount({ role: "owner", token, getPassphrase: () => $("pass").value, onUnlocked: async () => { $("unlock-msg").textContent = "Unlocked."; await refresh(); } });
