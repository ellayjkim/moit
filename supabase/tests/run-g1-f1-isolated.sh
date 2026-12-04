#!/bin/sh
set -eu

# Run from the integration repository. The isolated stack must already use
# project moit-f1-isolated and ports 55321/55322. No environment files are copied.
root=$(git rev-parse --show-toplevel)
scratch=$(mktemp -d /tmp/moit-f1-http.XXXXXX)
cd "$root"
tar -czf - --exclude .git --exclude node_modules --exclude .next --exclude '.env*' --exclude '*.tsbuildinfo' . | tar -xzf - -C "$scratch"
cd "$scratch"
python3 - <<'PY'
from pathlib import Path
p = Path('src/app/api/shared/[...g1]/route.ts')
s = p.read_text().replace('getPublicEvent, listPublicEvents', 'getPublicEvent, listPublicEvents, submitApplication')
needle = '  if (request.method === "POST" && path === "profile/me/complete")'
assert s.count(needle) == 1
s = s.replace(needle, '''  if (request.method === "POST" && path === "applications"
    && process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:55321"
    && configuredAuthOrigin() === "http://127.0.0.1:39181") {
    if (typeof body.event_id !== "string" || !uuid.test(body.event_id)
      || typeof body.age_notice_acknowledged !== "boolean") return g1Response(failed("VALIDATION_ERROR"));
    return g1Response(await submitApplication(body.event_id, body.age_notice_acknowledged));
  }
''' + needle)
p.write_text(s)
PY
npm ci --no-audit --no-fund
npm run build
node supabase/tests/g1-f1-isolated.mjs
