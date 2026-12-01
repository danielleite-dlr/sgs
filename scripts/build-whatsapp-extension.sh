#!/usr/bin/env bash
# ─── Empacota a extensão do WhatsApp Web para download no Gestor Beauty ─────────
# Gera apps/frontend/public/downloads/gestor-beauty-whatsapp.zip (servido pelo frontend
# em /downloads/gestor-beauty-whatsapp.zip). Troca a URL padrão pela do ambiente.
#
#   SGS_URL=https://sgs.exemplo.com.br ./scripts/build-whatsapp-extension.sh
# ──────────────────────────────────────────────────────────────────────────────
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=apps/whatsapp-extension
OUT=apps/frontend/public/downloads/gestor-beauty-whatsapp.zip
DEFAULT_URL="https://sgs.jessicaseixasmakeup.com.br"
URL="${SGS_URL:-$DEFAULT_URL}"
URL="${URL%/}"

if [[ ! "$URL" =~ ^https://[^/[:space:]]+$ && ! "$URL" =~ ^http://localhost(:[0-9]+)?$ ]]; then
  echo "ERRO: SGS_URL inválida: $URL" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"
python3 - "$SRC" "$OUT" "$DEFAULT_URL" "$URL" <<'PY'
import json, os, sys, zipfile
src, out, default, url = sys.argv[1:5]
skip_dirs = {'test'}
tmp = out + '.tmp'
with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
    for base, dirs, files in os.walk(src):
        dirs[:] = sorted(d for d in dirs if d not in skip_dirs and not d.startswith('.'))
        for f in sorted(files):
            if f.startswith('.'):
                continue
            path = os.path.join(base, f)
            rel = os.path.relpath(path, src)
            arc = os.path.join('gestor-beauty-whatsapp', rel)
            if rel == 'manifest.json':
                m = json.load(open(path, encoding='utf-8'))
                m['host_permissions'] = [h.replace(default, url) for h in m['host_permissions']]
                z.writestr(arc, json.dumps(m, ensure_ascii=False, indent=2) + '\n')
            elif rel == 'config.js':
                z.writestr(arc, open(path, encoding='utf-8').read().replace(default, url))
            else:
                z.write(path, arc)
os.replace(tmp, out)
PY
echo "  extensão: $OUT ($(du -h "$OUT" | cut -f1), $URL)"
