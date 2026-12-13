// End-to-end smoke test against the local server (same API contract as
// the Netlify Function): seed board -> add entry -> persisted -> search
// -> stats moved -> delete own -> cannot delete seed.
const base = process.env.BASE || "http://localhost:4173";
const token = "smoke-" + Date.now();
let fail = 0;
const check = (name, ok) => { console.log((ok ? "PASS" : "FAIL") + " " + name); if (!ok) fail++; };

const g1 = await (await fetch(base + "/api/entries")).json();
check("seed board loads", g1.entries.length >= 9 && g1.stats.total >= 9);

const title = "Smoke test handover " + Date.now();
const post = await fetch(base + "/api/entries", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ kind: "handover", title, detail: "Persisted?", tag: "grid", author: "Smoke", energy: 4, ownerToken: token }),
});
const posted = await post.json();
check("POST creates entry (201)", post.status === 201 && posted.entry.title === title);

const g2 = await (await fetch(base + "/api/entries?q=" + encodeURIComponent(title))).json();
check("entry persisted + searchable", g2.entries.some((e) => e.title === title));
check("stats moved", g2.stats.total === g1.stats.total + 1);

const bad = await fetch(base + "/api/entries", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ kind: "nope", title: "x" }),
});
check("invalid entry rejected (400)", bad.status === 400);

const delSeed = await fetch(base + "/api/entries?id=1", { method: "DELETE", headers: { "x-owner-token": token } });
check("cannot delete seed entry (403)", delSeed.status === 403);

const del = await fetch(base + "/api/entries?id=" + posted.entry.id, { method: "DELETE", headers: { "x-owner-token": token } });
check("delete own entry works", del.status === 200);

const html = await (await fetch(base + "/")).text();
check("homepage serves", html.includes("Shiftlight"));

console.log(fail ? `\n${fail} FAILURES` : "\nALL PASS");
process.exit(fail ? 1 : 0);
