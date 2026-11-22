-- KI-095 / T-706: repair JSON values that were stored as JSON strings.
--
-- drizzle-orm 0.31 with postgres-js encoded json/jsonb values twice, so an
-- object such as {"en":"Maths"} was stored as the string "{\"en\":\"Maths\"}".
-- src/lib/db/index.ts now passes JSON through unchanged; this turns existing
-- string values back into the objects and arrays they contain.
--
-- Only strings whose text starts with { or [ are converted. Running it again
-- changes nothing, and on an empty database it does nothing.
DO $$
DECLARE
  r record;
  typeof_fn text;
BEGIN
  FOR r IN
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type IN ('json', 'jsonb')
    ORDER BY table_name, column_name
  LOOP
    typeof_fn := CASE WHEN r.data_type = 'json' THEN 'json_typeof' ELSE 'jsonb_typeof' END;
    EXECUTE format(
      'UPDATE %I SET %I = (%I #>> %L)::%s WHERE %s(%I) = %L AND (%I #>> %L) ~ %L',
      r.table_name, r.column_name, r.column_name, '{}', r.data_type,
      typeof_fn, r.column_name, 'string', r.column_name, '{}', '^\s*[\[{]'
    );
  END LOOP;
END $$;
