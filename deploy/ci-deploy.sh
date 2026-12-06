#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# NikStore — CI deploy (run by GitHub Actions through a restricted SSH key)
#
# This file is the *forced command* of the deploy key in /root/.ssh/authorized_keys:
#   command="/var/www/nikstore/deploy/ci-deploy.sh",no-pty,no-port-forwarding,... ssh-ed25519 AAAA… github-actions-deploy
# so that key can do nothing but run this script. The only input is the SSH command line:
#   deploy              → deploy the latest origin/master
#   deploy <commit-sha> → deploy exactly that commit (also how you roll back to an older one)
#
# What it does: fetch → move the working tree to the commit → rebuild only the apps whose folder
# changed (one at a time — the server has 2 GB) → reload them with PM2 → health-check. If a build or
# the health check fails, it puts the previous commit back and rebuilds it.
# The work runs detached, so a dropped SSH connection can't kill a half-finished build.
# ─────────────────────────────────────────────────────────────────────────────
APP_DIR="${APP_DIR:-/var/www/nikstore}"
LOCK=/var/lock/nikstore-deploy.lock
LOG_DIR=/var/log/nikstore-deploy

# ── Parent: validate the request, start the detached worker, stream its log ──
if [ -z "${CI_DEPLOY_CHILD:-}" ]; then
  CMD="${SSH_ORIGINAL_COMMAND:-deploy}"
  if [[ "$CMD" == "deploy" ]]; then TARGET=""
  elif [[ "$CMD" =~ ^deploy\ ([0-9a-f]{7,40})$ ]]; then TARGET="${BASH_REMATCH[1]}"
  else echo "refused: expected 'deploy' or 'deploy <sha>'"; exit 2; fi

  mkdir -p "$LOG_DIR"
  LOGFILE="$LOG_DIR/$(date +%Y%m%d-%H%M%S).log"
  : > "$LOGFILE"
  CI_DEPLOY_CHILD=1 DEPLOY_TARGET="$TARGET" setsid nohup "$0" > "$LOGFILE" 2>&1 < /dev/null &
  # Show the worker's log until it reports a result (max 40 min), then use its verdict as our exit code.
  tail -n +1 -F "$LOGFILE" 2>/dev/null & TAIL=$!
  for _ in $(seq 1 1200); do grep -q '^DEPLOY-RESULT:' "$LOGFILE" && break; sleep 2; done
  sleep 1; kill "$TAIL" 2>/dev/null; wait "$TAIL" 2>/dev/null
  grep -q '^DEPLOY-RESULT:OK' "$LOGFILE"
  exit $?
fi

# ── Worker ──
set -uo pipefail
log() { echo "[$(date +%H:%M:%S)] $*"; }
finish() { echo "DEPLOY-RESULT:$1 $2"; exit "$3"; }

exec 9> "$LOCK"
flock -n 9 || finish FAIL "another deploy is already running" 3

cd "$APP_DIR" || finish FAIL "cannot cd $APP_DIR" 1
PREV=$(git rev-parse HEAD)

retry() { local n=0; until "$@"; do n=$((n+1)); [ $n -ge 4 ] && return 1; log "retry $n: $*"; sleep 5; done; }
retry git fetch -q origin master || finish FAIL "git fetch failed (is GitHub reachable?)" 1

if [ -n "${DEPLOY_TARGET:-}" ]; then
  DEST=$(git rev-parse --verify -q "${DEPLOY_TARGET}^{commit}") || finish FAIL "unknown commit ${DEPLOY_TARGET}" 1
else
  DEST=$(git rev-parse origin/master)
fi

log "current:  $(git log --oneline -1 "$PREV")"
log "deploying: $(git log --oneline -1 "$DEST")"
if [ "$PREV" = "$DEST" ]; then finish OK "already up to date" 0; fi

CHANGED=$(git diff --name-only "$PREV" "$DEST")
changed_in() { echo "$CHANGED" | grep -q "^$1/"; }
APPS=()   # "folder:pm2-name"
{ changed_in nikstore       || [[ "$CHANGED" == *deploy/ecosystem.config.js* ]]; } && APPS+=("nikstore:nikstore-backend")
changed_in nikstore-admin && APPS+=("nikstore-admin:nikstore-admin")
changed_in nikstore-nuxt  && APPS+=("nikstore-nuxt:nikstore-nuxt")
log "apps to rebuild: ${APPS[*]:-none (no app files changed)}"

move_to() { # $1 = commit; fast-forward when possible, otherwise (rollback) reset
  if git merge-base --is-ancestor HEAD "$1"; then git merge --ff-only -q "$1"; else git reset -q --hard "$1"; fi
}

build_app() { # $1 = folder, $2 = "ci" to force a clean npm ci
  local dir="$APP_DIR/$1"; cd "$dir" || return 1
  if [ "${2:-}" = ci ] || [ ! -d node_modules ] || echo "$CHANGED" | grep -q "^$1/package-lock.json"; then
    log "$1: npm ci"; npm ci --no-audit --no-fund > "/tmp/ci-npm-$1.log" 2>&1 || { tail -15 "/tmp/ci-npm-$1.log"; return 1; }
  fi
  log "$1: build"; npm run build > "/tmp/ci-build-$1.log" 2>&1 || { tail -20 "/tmp/ci-build-$1.log"; return 1; }
  cd "$APP_DIR"
}

healthy() {
  local i; for i in $(seq 1 24); do
    curl -sf --max-time 5 http://localhost:3001/api/v1/health > /dev/null \
      && curl -sf --max-time 10 -o /dev/null http://localhost:3000/ \
      && curl -sf --max-time 5 -o /dev/null http://localhost:4001/ && return 0
    sleep 5
  done; return 1
}

reload_apps() { local a; for a in "${APPS[@]}"; do pm2 reload "${a#*:}" --update-env > /dev/null 2>&1 || pm2 restart "${a#*:}" --update-env > /dev/null 2>&1; done; }

rollback() {
  log "ROLLING BACK to $(git log --oneline -1 "$PREV")"
  cd "$APP_DIR"; git reset -q --hard "$PREV"
  local a; for a in "${APPS[@]}"; do build_app "${a%%:*}" ci || log "rollback build of ${a%%:*} failed"; done
  reload_apps; healthy && log "rolled back, site is healthy" || log "WARNING: still unhealthy after rollback — check pm2 logs"
}

move_to "$DEST" || finish FAIL "could not move the working tree to $DEST (local changes on the server?)" 1

for a in "${APPS[@]}"; do
  build_app "${a%%:*}" || { rollback; finish FAIL "build of ${a%%:*} failed — previous version restored" 1; }
done
reload_apps
if ! healthy; then rollback; finish FAIL "health check failed after deploy — previous version restored" 1; fi

echo "$PREV" > "$APP_DIR/.last-deploy-sha"
finish OK "deployed $(git log --oneline -1 "$DEST")" 0
