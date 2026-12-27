// Plain browser script. It only sends the pasted plan view to the local program and shows what comes back.
const token = document.body.dataset.token;
const $ = (id) => document.getElementById(id);
let report = null;

async function api(method, path, body) {
  const r = await fetch(path, { method, headers: { "x-heirline-token": token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
}
const cell = (t, cls) => Object.assign(document.createElement("td"), { textContent: t, className: cls ?? "" });

$("verify-btn").onclick = async () => {
  $("msg").textContent = "checking...";
  try {
    report = await api("POST", "/api/notary/verify", { text: $("pkg").value });
    $("labels").textContent = report.labels.join("  |  ");
    $("msg").textContent = "";
    $("result").hidden = false;
    $("summary").textContent = report.allMatch ? "Every shard matches the plan." : "MISMATCH: at least one shard does not match the plan.";
    $("summary").className = report.allMatch ? "" : "bad";
    const bal = new Map(report.balances.map((b) => [b.address, b.stroops]));
    $("rows").replaceChildren(...report.verification.map((v) => {
      const tr = document.createElement("tr");
      tr.append(cell(String(v.index)), cell(v.address), v.ok ? cell("match") : cell(`FLAGGED (${v.reason})`, "bad"), cell((Number(bal.get(v.address) ?? 0) / 1e7).toFixed(7)));
      return tr;
    }));
    const val = report.valuation;
    $("value").textContent = val.price === null ? `No value shown: ${val.note ?? "no usable price"}.` : `Total ${report.totalXlm.toFixed(7)} XLM is about ${val.value.toFixed(2)} ${val.quote} at ${val.price.toFixed(4)} per XLM (median of ${val.used.length + val.excluded.filter((e) => e.reason === "outlier").length} fresh feeds).`;
    $("feeds").replaceChildren(...[
      ...val.used.map((u) => `${val.price === null ? "read" : "used"}: ${u.name} ${u.price}`),
      ...val.excluded.map((e) => `excluded (${e.reason}): ${e.name}${e.price !== undefined ? ` ${e.price}` : ""}: ${e.detail}`),
    ].map((t) => Object.assign(document.createElement("li"), { textContent: t })));
  } catch (e) { $("msg").textContent = e.message; }
};

$("export-btn").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
  a.download = `heirline-report-${report.generatedAt.slice(0, 10)}.json`;
  a.click();
};

fetch("/api/heir/status", { headers: { "x-heirline-token": token } }).then((r) => r.json()).then((s) => ($("labels").textContent = s.labels.join("  |  "))).catch(() => undefined);
