"use strict";
const $ = (s) => document.querySelector(s);
const KIND_LABEL = { handover: "⇄ Handover", win: "★ Win", watch: "◉ Watch-out", lesson: "✎ Lesson" };

let ownerToken = localStorage.getItem("shiftlight-owner");
if (!ownerToken) {
  ownerToken = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();
  localStorage.setItem("shiftlight-owner", ownerToken);
}
let myIds = new Set(JSON.parse(localStorage.getItem("shiftlight-mine") || "[]"));
let state = { entries: [], stats: null, mode: "connecting" };
let briefingText = "";

/* ---------- demo fallback (only if the Function/Database is unreachable) ---------- */
const DEMO_SEED = [
  { id: 1, kind: "handover", title: "Night shift: feeder 3 is stable again", detail: "Load back to normal after the 02:10 dip. Watch transformer B before noon.", tag: "grid", author: "Rani · night desk", energy: 3, isSeed: true, createdAt: new Date(Date.now() - 5 * 36e5).toISOString() },
  { id: 2, kind: "win", title: "Zero unplanned outages this week", detail: "First clean week since October. The new switching checklist is doing its job.", tag: "team", author: "Bagas · ops", energy: 5, isSeed: true, createdAt: new Date(Date.now() - 26 * 36e5).toISOString() },
  { id: 3, kind: "watch", title: "Rain cell moving in from the coast", detail: "Heavy rain around 16:00. Crews on standby, spare insulators loaded.", tag: "weather", author: "Rani · night desk", energy: 4, isSeed: true, createdAt: new Date(Date.now() - 9 * 36e5).toISOString() },
];
function demoLoad() {
  try { return JSON.parse(localStorage.getItem("shiftlight-demo")) || DEMO_SEED; }
  catch { return DEMO_SEED; }
}
function demoSave(rows) { localStorage.setItem("shiftlight-demo", JSON.stringify(rows)); }
function demoStats(rows) {
  const by = (k) => Object.entries(rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {}))
    .map(([key, n]) => ({ [k]: key, n })).sort((a, b) => b.n - a.n);
  return {
    total: rows.length,
    week: rows.filter((r) => Date.now() - new Date(r.createdAt) < 7 * 864e5).length,
    avgEnergy: rows.length ? Math.round((rows.reduce((s, r) => s + r.energy, 0) / rows.length) * 10) / 10 : 0,
    activeDays: new Set(rows.map((r) => r.createdAt.slice(0, 10))).size,
    voices: new Set(rows.map((r) => r.author)).size,
    byKind: by("kind"), byTag: by("tag").slice(0, 6),
    topTag: by("tag")[0]?.tag || "—",
  };
}

/* ---------- rendering ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ago = (iso) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 6e4));
  if (m < 60) return m + " min ago";
  if (m < 1440) return Math.round(m / 60) + " h ago";
  return Math.round(m / 1440) + " d ago";
};

function render() {
  const { entries, stats, mode } = state;
  const badge = $("#modeBadge");
  badge.textContent = mode === "database" ? "● Live · Netlify Database" : "● Demo · this browser only";
  badge.className = "mode-badge " + (mode === "database" ? "live" : "demo");

  if (stats) {
    $("#statTotal").textContent = stats.total;
    $("#statWeek").textContent = stats.week;
    $("#statVoices").textContent = stats.voices;
    $("#statEnergy").textContent = stats.avgEnergy;
    const bars = (rows, key) => {
      const max = Math.max(1, ...rows.map((r) => r.n));
      return rows.map((r) => `<div class="bar-row"><span>${esc(KIND_LABEL[r[key]] || r[key])}</span>
        <span class="bar"><i style="width:${Math.round((r.n / max) * 100)}%"></i></span><span>${r.n}</span></div>`).join("")
        || '<p class="empty">No data yet.</p>';
    };
    $("#byKind").innerHTML = bars(stats.byKind || [], "kind");
    $("#byTag").innerHTML = bars(stats.byTag || [], "tag");
    $("#yearLine").textContent =
      `${stats.total} entries across ${stats.activeDays} active days, from ${stats.voices} voices. ` +
      `The thing your team logs most is “${stats.topTag}”, and the average shift ends at ${stats.avgEnergy}/5 energy.`;
  }

  $("#entries").innerHTML = entries.length ? entries.map((e) => `
    <article class="entry">
      <div class="entry-meta">
        <span class="chip ${esc(e.kind)}">${esc(KIND_LABEL[e.kind] || e.kind)}</span>
        <span class="chip tag">#${esc(e.tag)}</span>
        ${e.isSeed ? '<span class="chip sample">sample</span>' : ""}
      </div>
      <h3>${esc(e.title)}</h3>
      ${e.detail ? `<p>${esc(e.detail)}</p>` : ""}
      <div class="entry-meta">
        <span>${esc(e.author)}</span><span>·</span><span>${ago(e.createdAt)}</span>
        <span class="energy" title="Energy ${e.energy}/5">${"●".repeat(e.energy)}${"○".repeat(5 - e.energy)}</span>
        ${myIds.has(e.id) ? `<button class="delete-btn" data-delete="${e.id}">Delete mine</button>` : ""}
      </div>
    </article>`).join("")
    : '<p class="empty">Nothing here yet — write the first entry above.</p>';

  document.querySelectorAll("[data-delete]").forEach((b) =>
    b.addEventListener("click", () => deleteEntry(Number(b.dataset.delete))));

  // Morning briefing, composed from the newest rows of each kind.
  const pick = (kind, n) => entries.filter((e) => e.kind === kind).slice(0, n);
  const line = (e) => `• ${e.title}${e.detail ? " — " + e.detail : ""} (${e.author})`;
  const sections = [
    ["Handovers to know", pick("handover", 3)],
    ["Watch out for", pick("watch", 2)],
    ["Wins to carry forward", pick("win", 2)],
    ["Lesson of the week", pick("lesson", 1)],
  ].filter(([, rows]) => rows.length);
  briefingText = "☀ Shiftlight morning briefing — " +
    new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + "\n\n" +
    sections.map(([h, rows]) => h + ":\n" + rows.map(line).join("\n")).join("\n\n");
  $("#briefingDate").textContent = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  $("#briefingBody").innerHTML = sections.length
    ? sections.map(([h, rows]) => `<b>${esc(h)}</b>\n` + rows.map((e) => esc(line(e))).join("\n")).join("\n\n")
    : "No entries yet. Log the first handover and the briefing writes itself.";
}

/* ---------- data ---------- */
async function load() {
  const kind = $("#kindFilter").value;
  const q = $("#search").value.trim();
  try {
    const res = await fetch(`/api/entries?kind=${encodeURIComponent(kind)}&q=${encodeURIComponent(q)}`);
    if (!res.ok) throw new Error("api " + res.status);
    const data = await res.json();
    state = { entries: data.entries, stats: data.stats, mode: "database" };
  } catch {
    let rows = demoLoad();
    const all = rows;
    if (kind) rows = rows.filter((r) => r.kind === kind);
    if (q) rows = rows.filter((r) => (r.title + r.detail + r.tag).toLowerCase().includes(q.toLowerCase()));
    state = { entries: rows, stats: demoStats(all), mode: "demo" };
  }
  render();
}

async function deleteEntry(id) {
  if (state.mode === "database") {
    const res = await fetch(`/api/entries?id=${id}`, { method: "DELETE", headers: { "x-owner-token": ownerToken } });
    if (res.ok) { const d = await res.json(); state = { entries: d.entries, stats: d.stats, mode: "database" }; }
  } else {
    demoSave(demoLoad().filter((r) => r.id !== id));
    await load(); return;
  }
  myIds.delete(id);
  localStorage.setItem("shiftlight-mine", JSON.stringify([...myIds]));
  render();
}

$("#entryForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const payload = {
    kind: f.get("kind"), title: f.get("title"), detail: f.get("detail"),
    tag: f.get("tag"), author: f.get("author"), energy: Number(f.get("energy")), ownerToken,
  };
  const msg = $("#formMsg");
  $("#submitBtn").disabled = true;
  try {
    if (state.mode === "database") {
      const res = await fetch("/api/entries", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save. Try again.");
      myIds.add(data.entry.id);
      localStorage.setItem("shiftlight-mine", JSON.stringify([...myIds]));
      state = { entries: data.entries, stats: data.stats, mode: "database" };
      msg.textContent = "Logged. It's in Netlify Database now — reload the page, it's still there.";
    } else {
      const rows = demoLoad();
      const entry = { ...payload, id: Date.now(), author: payload.author || "Anonymous",
        tag: (payload.tag || "general").toLowerCase(), isSeed: false, createdAt: new Date().toISOString() };
      delete entry.ownerToken;
      rows.unshift(entry); demoSave(rows);
      myIds.add(entry.id);
      localStorage.setItem("shiftlight-mine", JSON.stringify([...myIds]));
      msg.textContent = "Saved in demo mode (this browser). On Netlify this writes to the database.";
      await load();
    }
    msg.className = "form-msg";
    ev.target.reset();
    document.querySelector('#entryForm input[value="handover"]').checked = true;
    render();
    document.querySelector("#board").scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    msg.textContent = err.message;
    msg.className = "form-msg error";
  } finally {
    $("#submitBtn").disabled = false;
  }
});

let searchTimer;
$("#search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(load, 300); });
$("#kindFilter").addEventListener("change", load);

async function copyBriefing() {
  try { await navigator.clipboard.writeText(briefingText); }
  catch {
    const ta = document.createElement("textarea");
    ta.value = briefingText; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); ta.remove();
  }
  const msg = $("#formMsg");
  msg.textContent = "Morning briefing copied — paste it into your team chat.";
  msg.className = "form-msg";
}
$("#copyBriefing").addEventListener("click", copyBriefing);
$("#copyBriefingTop").addEventListener("click", copyBriefing);

load();
