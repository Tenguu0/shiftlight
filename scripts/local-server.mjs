// Local verification server: serves public/ and implements the exact
// same /api/entries contract as netlify/functions/entries.mjs, backed by
// a JSON file instead of Postgres. Used only for local testing — on
// Netlify, the Function + Netlify Database handle everything.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataFile = join(root, "scripts", ".local-data.json");
const PORT = process.env.PORT || 4173;
const hash = (t) => createHash("sha256").update(String(t)).digest("hex");
const KINDS = new Set(["handover", "win", "watch", "lesson"]);

const seed = () => {
  const now = Date.now();
  const rows = [
    ["handover","Night shift: feeder 3 is stable again","Load back to normal after the 02:10 dip. Watch the temperature trend on transformer B before noon.","grid","Rani · night desk",3,5],
    ["watch","Rain cell moving in from the coast","Radar shows heavy rain around 16:00. Crews on standby, spare insulators already loaded.","weather","Rani · night desk",4,9],
    ["win","Zero unplanned outages this week","First clean week since October. The new switching checklist is doing its job.","team","Bagas · ops",5,24],
    ["lesson","Label both ends of every cable","Spent 40 minutes tracing one unlabelled lead. Ten seconds of tape would have saved the hour.","craft","Bagas · ops",2,30],
    ["handover","Generator test moved to Thursday","Fuel delivery confirmed for Wednesday evening. Do not start the test before the delivery note is signed.","plant","Sari · morning desk",3,48],
    ["win","New operator passed solo assessment","Dimas handled a full switching sequence alone, calmly, first try. Roster pressure eases next month.","team","Sari · morning desk",5,72],
    ["watch","Battery bank B voltage drifting","Down 0.4V over two weeks. Not urgent, but put it on the January maintenance list now.","plant","Rani · night desk",3,96],
    ["lesson","Write the handover for a tired reader","Short lines. Numbers first. The next shift reads this at 3 a.m. — write like it.","craft","Bagas · ops",4,120],
    ["handover","All quiet on the river crossing","Water level normal, access road dry. Next inspection due after the holiday week.","grid","Sari · morning desk",4,144],
  ];
  return rows.map(([kind,title,detail,tag,author,energy,h], i) => ({
    id: i + 1, kind, title, detail, tag, author, energy,
    ownerHash: "seed", isSeed: true, createdAt: new Date(now - h * 36e5).toISOString(),
  }));
};
let rows = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, "utf8")) : seed();
const save = () => writeFileSync(dataFile, JSON.stringify(rows, null, 2));
save();

const pub = ({ ownerHash, ...r }) => r;
function stats() {
  const by = (k) => Object.entries(rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {}))
    .map(([key, n]) => ({ [k]: key, n })).sort((a, b) => b.n - a.n);
  return {
    total: rows.length,
    week: rows.filter((r) => Date.now() - new Date(r.createdAt) < 7 * 864e5).length,
    avgEnergy: rows.length ? Math.round((rows.reduce((s, r) => s + r.energy, 0) / rows.length) * 10) / 10 : 0,
    activeDays: new Set(rows.map((r) => r.createdAt.slice(0, 10))).size,
    voices: new Set(rows.map((r) => r.author)).size,
    byKind: by("kind"), byTag: by("tag").slice(0, 6), topTag: by("tag")[0]?.tag || "—",
  };
}
const board = (kind, q) => rows
  .filter((r) => (!kind || r.kind === kind) && (!q || (r.title + r.detail + r.tag).toLowerCase().includes(q.toLowerCase())))
  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 120).map(pub);

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const send = (code, body, type = "application/json") => {
    res.writeHead(code, { "content-type": type }); res.end(body);
  };
  if (url.pathname === "/api/entries") {
    if (req.method === "GET") {
      const kind = KINDS.has(url.searchParams.get("kind")) ? url.searchParams.get("kind") : "";
      return send(200, JSON.stringify({ mode: "database", entries: board(kind, url.searchParams.get("q") || ""), stats: stats() }));
    }
    if (req.method === "POST") {
      let raw = ""; for await (const c of req) raw += c;
      const b = JSON.parse(raw || "{}");
      if (!KINDS.has(b.kind) || String(b.title || "").trim().length < 3)
        return send(400, JSON.stringify({ error: "Pick a type and give your entry a title (3+ characters)." }));
      const entry = {
        id: Math.max(0, ...rows.map((r) => r.id)) + 1, kind: b.kind,
        title: String(b.title).slice(0, 90), detail: String(b.detail || "").slice(0, 600),
        tag: (String(b.tag || "general").toLowerCase().replace(/[^a-z0-9-]/g, "") || "general"),
        author: String(b.author || "Anonymous").slice(0, 32) || "Anonymous",
        energy: Math.min(5, Math.max(1, Math.round(Number(b.energy) || 3))),
        ownerHash: b.ownerToken ? hash(b.ownerToken) : "", isSeed: false,
        createdAt: new Date().toISOString(),
      };
      rows.unshift(entry); save();
      return send(201, JSON.stringify({ mode: "database", entry: pub(entry), entries: board("", ""), stats: stats() }));
    }
    if (req.method === "DELETE") {
      const id = Number(url.searchParams.get("id"));
      const before = rows.length;
      rows = rows.filter((r) => !(r.id === id && !r.isSeed && r.ownerHash === hash(req.headers["x-owner-token"] || "")));
      if (rows.length === before) return send(403, JSON.stringify({ error: "Only the browser that wrote an entry can delete it." }));
      save();
      return send(200, JSON.stringify({ mode: "database", entries: board("", ""), stats: stats() }));
    }
  }
  const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  try { send(200, readFileSync(join(root, "public", file)), MIME[extname(file)] || "text/plain"); }
  catch { send(404, "not found", "text/plain"); }
}).listen(PORT, () => console.log(`Shiftlight local: http://localhost:${PORT}`));
