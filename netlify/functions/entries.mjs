// Shiftlight API — every read and write goes through Netlify Database
// (managed Postgres). The board, the pattern stats and the morning
// briefing are all computed from rows in the `entries` table, so the
// database is the product, not an add-on.
import { getDatabase } from "@netlify/database";
import { createHash } from "node:crypto";

const KINDS = new Set(["handover", "win", "watch", "lesson"]);
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const hash = (token) => createHash("sha256").update(String(token)).digest("hex");

function publicRow(r) {
  return {
    id: Number(r.id),
    kind: r.kind,
    title: r.title,
    detail: r.detail,
    tag: r.tag,
    author: r.author,
    energy: Number(r.energy),
    isSeed: Boolean(r.is_seed),
    createdAt: new Date(r.created_at).toISOString(),
  };
}

async function board(db, kind, q) {
  const like = `%${q}%`;
  const rows = await db.sql`
    SELECT id, kind, title, detail, tag, author, energy, is_seed, created_at
    FROM entries
    WHERE (${kind}::text = '' OR kind = ${kind})
      AND (${q}::text = '' OR title ILIKE ${like} OR detail ILIKE ${like} OR tag ILIKE ${like})
    ORDER BY created_at DESC
    LIMIT 120`;
  return rows.map(publicRow);
}

async function stats(db) {
  const [totals] = await db.sql`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS week,
           coalesce(round(avg(energy)::numeric, 1), 0)::float AS avg_energy,
           count(DISTINCT date_trunc('day', created_at))::int AS active_days,
           count(DISTINCT author)::int AS voices
    FROM entries`;
  const byKind = await db.sql`
    SELECT kind, count(*)::int AS n FROM entries GROUP BY kind ORDER BY n DESC`;
  const byTag = await db.sql`
    SELECT tag, count(*)::int AS n FROM entries GROUP BY tag ORDER BY n DESC, tag LIMIT 6`;
  const energyByKind = await db.sql`
    SELECT kind, round(avg(energy)::numeric, 1)::float AS avg_energy
    FROM entries GROUP BY kind`;
  return {
    total: totals.total,
    week: totals.week,
    avgEnergy: totals.avg_energy,
    activeDays: totals.active_days,
    voices: totals.voices,
    byKind,
    byTag,
    energyByKind,
    topTag: byTag[0]?.tag ?? "—",
  };
}

export default async (req) => {
  let db;
  try {
    db = getDatabase();
  } catch {
    return json({ error: "database_unavailable" }, 503);
  }

  try {
    const url = new URL(req.url);

    if (req.method === "GET") {
      const kind = KINDS.has(url.searchParams.get("kind")) ? url.searchParams.get("kind") : "";
      const q = clean(url.searchParams.get("q"), 60);
      const [entries, s] = await Promise.all([board(db, kind, q), stats(db)]);
      return json({ mode: "database", entries, stats: s });
    }

    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const kind = KINDS.has(body.kind) ? body.kind : null;
      const title = clean(body.title, 90);
      const detail = clean(body.detail, 600);
      const tag = (clean(body.tag, 24).toLowerCase().replace(/[^a-z0-9-]/g, "") || "general");
      const author = clean(body.author, 32) || "Anonymous";
      const energy = Math.min(5, Math.max(1, Math.round(Number(body.energy) || 3)));
      const token = clean(body.ownerToken, 80);
      if (!kind || title.length < 3) {
        return json({ error: "Pick a type and give your entry a title (3+ characters)." }, 400);
      }
      // Gentle abuse brake: one author name cannot flood the board.
      const [recent] = await db.sql`
        SELECT count(*)::int AS n FROM entries
        WHERE author = ${author} AND created_at >= now() - interval '1 minute'`;
      if (recent.n >= 6) return json({ error: "Slow down a moment — too many entries in a minute." }, 429);

      const [row] = await db.sql`
        INSERT INTO entries (kind, title, detail, tag, author, energy, owner_hash)
        VALUES (${kind}, ${title}, ${detail}, ${tag}, ${author}, ${energy}, ${token ? hash(token) : ""})
        RETURNING id, kind, title, detail, tag, author, energy, is_seed, created_at`;
      const [entries, s] = await Promise.all([board(db, "", ""), stats(db)]);
      return json({ mode: "database", entry: publicRow(row), entries, stats: s }, 201);
    }

    if (req.method === "DELETE") {
      const id = Number(url.searchParams.get("id"));
      const token = req.headers.get("x-owner-token") || "";
      if (!id || !token) return json({ error: "Missing entry or owner token." }, 400);
      const deleted = await db.sql`
        DELETE FROM entries WHERE id = ${id} AND owner_hash = ${hash(token)} AND is_seed = FALSE
        RETURNING id`;
      if (!deleted.length) return json({ error: "Only the browser that wrote an entry can delete it." }, 403);
      const [entries, s] = await Promise.all([board(db, "", ""), stats(db)]);
      return json({ mode: "database", entries, stats: s });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (err) {
    console.error("entries function failed", err);
    return json({ error: "database_unavailable" }, 503);
  }
};

export const config = { path: "/api/entries" };
