ALTER TABLE responses ADD COLUMN form TEXT NOT NULL DEFAULT 'srilanka';
CREATE INDEX responses_form_idx ON responses (form);
