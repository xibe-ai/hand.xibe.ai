#!/usr/bin/env bash
# Self-deploy driver for hand.xibe.ai. Run by the webhook (instant: a push to
# this repo, a push to 1ay1/hand that touches what the site shows, or a hand
# release) and by the systemd timer (30-minute backstop). Safe to run any time
# and concurrently: one deploy at a time, a burst of triggers folds into one
# follow-up run, and nothing is built when nothing changed.
#
# The checkout it deploys from is its own (~/.cache/hand-site/repo) and is
# reset to origin/main on every run, so never edit in it.
#
# All of it sits inside main(), called on the last line: git reset rewrites
# this very file, and bash must not read the rest of a script that changed
# under it.
set -uo pipefail

main() {
  local PROJECT="${HAND_SITE_CHECKOUT:-$HOME/.cache/hand-site/repo}"
  local REMOTE="${HAND_SITE_REMOTE:-git@github.com:xibe-ai/hand.xibe.ai.git}"
  local HAND_REMOTE="https://github.com/1ay1/hand.git"
  local BRANCH=main
  local LOCK="/tmp/hand-site-autodeploy.lock"
  local STATE="$HOME/.cache/hand-site/last-built"
  local MAX_SKIP_HOURS="${MAX_SKIP_HOURS:-12}"
  local LOGDIR="$HOME/.cache/hand-site"; mkdir -p "$LOGDIR"
  local LOG="$LOGDIR/autodeploy.log"
  log() { echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*" | tee -a "$LOG"; }

  exec 9>"$LOCK"
  if ! flock -n 9; then
    log "deploy in progress: requesting a follow-up run"
    touch "$LOCK.rerun"
    return 0
  fi

  once() {
    if [ ! -d "$PROJECT/.git" ]; then
      log "cloning $REMOTE"
      mkdir -p "$(dirname "$PROJECT")"
      git clone --quiet "$REMOTE" "$PROJECT" || { log "clone failed"; return 1; }
    fi
    cd "$PROJECT" || return 1
    git fetch --quiet origin "$BRANCH" || { log "git fetch failed"; return 1; }
    local sha hand_sha hand_tag
    sha=$(git rev-parse "origin/$BRANCH")
    git reset --hard --quiet "origin/$BRANCH" || { log "git reset failed"; return 1; }
    # what the site shows comes from hand's main and its newest tag
    hand_sha=$(timeout 30 git ls-remote "$HAND_REMOTE" refs/heads/main | cut -c1-40)
    hand_tag=$(timeout 30 git ls-remote --tags --refs --sort=-v:refname "$HAND_REMOTE" 'v*' | head -1 | sed 's|.*refs/tags/||')

    local LAST_SHA="" LAST_HAND="" LAST_TAG="" LAST_EPOCH=0
    # shellcheck disable=SC1090
    [ -r "$STATE" ] && . "$STATE"
    local age_h=$(( ($(date -u +%s) - LAST_EPOCH) / 3600 ))

    if [ "${FORCE:-0}" != "1" ] && [ "$sha" = "$LAST_SHA" ] && [ "$hand_sha" = "$LAST_HAND" ] \
       && [ "$hand_tag" = "$LAST_TAG" ] && [ "$age_h" -lt "$MAX_SKIP_HOURS" ]; then
      log "no change (site ${sha:0:7}, hand ${hand_sha:0:7} $hand_tag, built ${age_h}h ago): skipping"
      return 0
    fi
    log "building site ${sha:0:7} for hand ${hand_sha:0:7} ($hand_tag)"
    if bash "$PROJECT/deploy/deploy.sh" >>"$LOG" 2>&1 || { log "deploy failed, retrying once"; bash "$PROJECT/deploy/deploy.sh" >>"$LOG" 2>&1; }; then
      log "deploy OK: https://hand.xibe.ai is at ${sha:0:7} (hand ${hand_sha:0:7}, $hand_tag)"
      printf 'LAST_SHA=%s\nLAST_HAND=%s\nLAST_TAG=%s\nLAST_EPOCH=%s\n' "$sha" "$hand_sha" "$hand_tag" "$(date -u +%s)" > "$STATE"
    else
      log "deploy FAILED twice (see $LOG)"
      return 1
    fi
  }

  local rc=0
  once || rc=1
  if [ -f "$LOCK.rerun" ]; then
    rm -f "$LOCK.rerun"
    log "follow-up run requested during the build"
    FORCE=1 once || rc=1
  fi
  return $rc
}

main "$@"
exit $?
