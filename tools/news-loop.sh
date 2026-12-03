#!/usr/bin/env bash
# Dauerlauf: GitHub startet geplante Läufe (cron) oft nur 1–2x am Tag. Darum holt ein Lauf
# selbst alle 30 Minuten, gut 5,5 Stunden lang, und startet dann seinen Nachfolger.
# Der cron-Zeitplan bleibt nur als Wächter: Er startet einen neuen Dauerlauf, falls keiner läuft.
set -u
API="repos/$GITHUB_REPOSITORY/actions"
if [ "${CHAIN:-}" != "1" ]; then
  andere=$(gh api "$API/workflows/news.yml/runs?status=in_progress&per_page=20" \
    --jq "[.workflow_runs[] | select(.id != $GITHUB_RUN_ID)] | length" 2>/dev/null || echo 0)
  if [ "${andere:-0}" -gt 0 ]; then echo "Ein Dauerlauf läuft schon – nichts zu tun."; exit 0; fi
fi
start=$(date +%s); ende=$((start + ${LOOP_MIN:-330} * 60)); n=0
while :; do
  n=$((n + 1)); echo "::group::Abruf $n ($(date -u +%H:%MZ))"
  bash tools/news-run.sh || echo "::warning::Abruf $n fehlgeschlagen"
  echo "::endgroup::"
  naechster=$((start + n * ${EVERY_MIN:-30} * 60))
  [ "$naechster" -ge "$ende" ] && break
  jetzt=$(date +%s); [ "$naechster" -gt "$jetzt" ] && sleep $((naechster - jetzt))
done
if [ "${LOOP_MIN:-330}" -ge 60 ]; then
  warte=$((naechster - 60 - $(date +%s))); [ "$warte" -gt 0 ] && sleep "$warte"
  echo "Starte Nachfolger …"
  gh api -X POST "$API/workflows/news.yml/dispatches" -f ref="${GITHUB_REF_NAME:-main}" -f 'inputs[chain]=1' \
    || echo "::warning::Nachfolger konnte nicht gestartet werden (Wächter übernimmt)"
fi
