#!/usr/bin/env bash
# Build the hand website and publish it to hand.xibe.ai. Safe to re-run.
# Normally run by autodeploy.sh, which pulls first.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEBROOT="/var/www/hand.xibe.ai"
NGINX_SRC="$ROOT/deploy/hand.xibe.ai.nginx"
NGINX_DST="/etc/nginx/sites-available/hand.xibe.ai"
export NEXT_TELEMETRY_DISABLED=1

cd "$ROOT"
echo "==> build ($(git -C "$ROOT" rev-parse --short HEAD))"
# dependencies: only when the lockfile moved
LOCKSUM="$(sha256sum package-lock.json | cut -c1-16)"
if [ ! -d node_modules ] || [ "$(cat node_modules/.locksum 2>/dev/null)" != "$LOCKSUM" ]; then
  npm ci --no-audit --no-fund
  echo "$LOCKSUM" > node_modules/.locksum
fi
rm -rf out
npm run build   # scripts/prepare.mjs pulls hand's docs, schemes and release, then next build

# nginx serves foo.html.gz to clients that take gzip (gzip_static): squeeze once here
find out -type f \( -name '*.html' -o -name '*.js' -o -name '*.css' -o -name '*.json' -o -name '*.txt' -o -name '*.xml' -o -name '*.webmanifest' -o -name '*.ansi' \) \
  -size +1k -exec gzip -9 -k -f {} +

echo "==> publish to $WEBROOT"
sudo -n /usr/bin/mkdir -p "$WEBROOT"
sudo -n /usr/bin/rsync -a --delete /home/ayush/.cache/hand-site/repo/out/ "$WEBROOT/"
sudo -n /usr/bin/chown -R http:http "$WEBROOT"

# The vhost lives in git too; reload nginx only when it actually changed.
if ! sudo -n /usr/bin/cmp -s "$NGINX_SRC" "$NGINX_DST" 2>/dev/null; then
  echo "==> nginx vhost changed: installing"
  sudo -n /usr/bin/cp "$NGINX_SRC" "$NGINX_DST"
  sudo -n /usr/bin/ln -sf "$NGINX_DST" /etc/nginx/sites-enabled/hand.xibe.ai
  sudo -n /usr/bin/nginx -t
  sudo -n /usr/bin/systemctl reload nginx
fi
node scripts/submit-indexnow.mjs || true
echo "==> live: https://handterm.org"
