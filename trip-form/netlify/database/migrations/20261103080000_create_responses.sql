CREATE TABLE responses (
  id SERIAL PRIMARY KEY,
  ref TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  name TEXT,
  email TEXT,
  phone TEXT,
  arrival DATE,
  payment_terms TEXT,
  terms_accepted_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'new',
  fields JSONB NOT NULL
);
CREATE INDEX responses_created_at_idx ON responses (created_at DESC);
