import { getDatabase } from "@netlify/database";

const MAX_BYTES = 100_000;
const str = (v, n = 300) => (typeof v === "string" ? v.trim().slice(0, n) : null) || null;
const json = (body, status = 200) => Response.json(body, { status });
const FORMS = ["srilanka", "outbound"];

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json({ error: "Submission is too large" }, 413);

  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (body.website) return json({ ok: true }); // honeypot: bots fill hidden fields

  const form = FORMS.includes(body.form) ? body.form : "srilanka";
  const ref = str(body.ref, 40);
  const fields = Array.isArray(body.fields) ? body.fields.slice(0, 200) : null;
  if (!ref || !fields) return json({ error: "Missing reference or answers" }, 400);
  if (!str(body.name)) return json({ error: "Lead traveller's name is required" }, 400);
  if (form === "srilanka" && !str(body.paymentTerms)) return json({ error: "Payment terms are required" }, 400);
  if (!str(body.termsAcceptedAt)) return json({ error: "Booking terms must be accepted" }, 400);

  const arrival = /^\d{4}-\d{2}-\d{2}$/.test(body.arrival || "") ? body.arrival : null;
  const db = getDatabase();
  await db.sql`
    INSERT INTO responses (form, ref, name, email, phone, arrival, payment_terms, terms_accepted_at, fields)
    VALUES (${form}, ${ref}, ${str(body.name)}, ${str(body.email)}, ${str(body.phone, 60)}, ${arrival},
            ${str(body.paymentTerms)}, ${str(body.termsAcceptedAt, 40)}, ${JSON.stringify(fields)}::jsonb)
    ON CONFLICT (ref) DO NOTHING`;
  return json({ ok: true, ref }, 201);
};

export const config = { path: "/api/submit" };
