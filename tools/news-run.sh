#!/usr/bin/env bash
# Ein Abruf: Schlagzeilen + Kurse holen, Tageswissen ergänzen, alles in den Zweig news-daten legen.
# Braucht GITHUB_TOKEN und GITHUB_REPOSITORY (setzt die Action).
set -u
node tools/news-feeds.mjs /tmp/news.json /tmp/quotes.json || exit 1
curl -sfL "https://raw.githubusercontent.com/$GITHUB_REPOSITORY/news-daten/wissen.json" -o /tmp/wissen-alt.json || echo '{}' > /tmp/wissen-alt.json
node tools/daily-learn.mjs /tmp/news.json /tmp/quotes.json /tmp/wissen-alt.json /tmp/wissen.json || echo "Tageswissen fehlgeschlagen (weiter)"
(
  cd /tmp && rm -rf out && mkdir out && cd out
  git init -q -b news-daten
  cp /tmp/news.json .
  cp /tmp/quotes.json . 2>/dev/null || true
  cp /tmp/wissen.json . 2>/dev/null || true
  git config user.name "github-actions[bot]"
  git config user.email "41898699+github-actions[bot]@users.noreply.github.com"
  git add news.json; for f in quotes.json wissen.json; do [ -f $f ] && git add $f; done
  git commit -qm "Nachrichten $(date -u +%Y-%m-%dT%H:%MZ)"
  git push -qf "https://x-access-token:$GITHUB_TOKEN@github.com/$GITHUB_REPOSITORY.git" news-daten
)
