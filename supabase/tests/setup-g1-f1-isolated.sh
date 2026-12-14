#!/bin/sh
set -eu
umask 077

: "${MOIT_SUPABASE_CLI:?Set MOIT_SUPABASE_CLI to the local CLI path}"
root=$(git rev-parse --show-toplevel)
scratch=/tmp/moit-f1-local-stack
mkdir -p "$scratch/supabase/migrations"
chmod 700 "$scratch"
if [ ! -f "$scratch/supabase/config.jsonc" ]; then
  cp "$root/supabase/config.jsonc" "$scratch/supabase/config.jsonc"
  python3 - "$scratch/supabase/config.jsonc" <<'PY'
from pathlib import Path
import re
import sys
p = Path(sys.argv[1])
source = p.read_text().replace('"moit-g1-prep"', '"moit-f1-isolated"')
source = re.sub(r'543(2[0-9])', r'553\1', source)
source = source.replace('8083', '8183').replace('127.0.0.1:3000', '127.0.0.1:39181')
source = re.sub(r'^      "github": \{.*?^      \},\n', '', source, flags=re.M | re.S)
p.write_text(source)
PY
fi
python3 - "$scratch/supabase/config.jsonc" <<'PY'
from pathlib import Path
import re
import sys
p = Path(sys.argv[1])
source = p.read_text()
assert re.findall(r'^  "project_id": "([^"]+)",', source, re.M) == ['moit-f1-isolated']
assert '"port": 55321' in source and '"port": 55322' in source
assert not (p.parent / '.temp/project-ref').exists()
PY
cp "$root"/supabase/migrations/*.sql "$scratch/supabase/migrations/"
cd "$scratch"
"$MOIT_SUPABASE_CLI" start > start.private.log 2>&1
"$MOIT_SUPABASE_CLI" migration up --local > migration.private.log 2>&1
printf '%s\n' 'Isolated Supabase ready on ports 55321 and 55322.'
