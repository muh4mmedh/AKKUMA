import { getDatabase } from "@netlify/database";
import { timingSafeEqual, createHash } from "node:crypto";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
};
const json = (body, status = 200) => Response.json(body, { status, headers: CORS });
const STATUSES = ["new", "contacted", "quoted", "booked", "closed"];

function authorised(req) {
  const want = process.env.ADMIN_PASSWORD || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!want || !got) return false;
  const h = (s) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(want), h(got));
}

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (!authorised(req)) return json({ error: "Wrong password" }, 401);
  const db = getDatabase();
  const url = new URL(req.url);
  const id = Number(url.searchParams.get("id"));

  if (req.method === "GET" && id) {
    const [row] = await db.sql`SELECT * FROM responses WHERE id = ${id}`;
    return row ? json(row) : json({ error: "Response not found" }, 404);
  }
  if (req.method === "GET") {
    const rows = await db.sql`
      SELECT id, form, ref, created_at, name, email, phone, arrival, payment_terms, terms_accepted_at, status
      FROM responses ORDER BY created_at DESC LIMIT 500`;
    return json(rows);
  }
  if (req.method === "PATCH" && id) {
    const { status } = await req.json().catch(() => ({}));
    if (!STATUSES.includes(status)) return json({ error: `Status must be one of ${STATUSES.join(", ")}` }, 400);
    const [row] = await db.sql`UPDATE responses SET status = ${status} WHERE id = ${id} RETURNING id, status`;
    return row ? json(row) : json({ error: "Response not found" }, 404);
  }
  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: "/api/responses" };
