#!/usr/bin/env bash
# Publica _site en la rama gh-pages, que es la que sirve GitHub Pages.
# Conserva el historial de gh-pages, así que cada versión publicada se puede recuperar.
set -euo pipefail

[[ -n ${GITHUB_ACTIONS:-} ]] || { echo "Este script solo se ejecuta en GitHub Actions." >&2; exit 1; }
[[ -f _site/index.html ]] || { echo "Falta _site: ejecuta antes jekyll build." >&2; exit 1; }

out="$(mktemp -d)/gh-pages"
git fetch --depth 1 origin gh-pages
git worktree add -B gh-pages "$out" FETCH_HEAD
git -C "$out" rm -rq --ignore-unmatch .
cp -a _site/. "$out"/
touch "$out/.nojekyll"
git -C "$out" add -A
if git -C "$out" diff --cached --quiet; then echo "Sin cambios que publicar."; exit 0; fi
git -C "$out" -c user.name="GitHub Actions" \
  -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
  commit -qm "Publicar ${GITHUB_SHA::7}"
git -C "$out" push origin gh-pages
