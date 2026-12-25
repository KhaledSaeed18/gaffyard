#!/bin/sh
# Server-rendered root element per cookie and locale, before any script runs.
B=${BASE:-http://localhost:3100}
root() { curl -s "$@" | grep -oE '<html[^>]*>|<div class="[^"]*" data-astryx-theme="[^"]*"[^>]*>' | sed -E 's/class="[^"]*"/class="…"/' | head -2 | tr '\n' ' '; echo; }
echo "/ (accept ar)      -> $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -H 'accept-language: ar' $B/)"
echo "/ (accept en)      -> $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -H 'accept-language: en' $B/)"
printf 'en no cookie       -> '; root $B/en/themes
printf 'en dark cookie     -> '; root -b gy-mode=dark $B/en/themes
printf 'en light cookie    -> '; root -b gy-mode=light $B/en/themes
printf 'ar dark cookie     -> '; root -b gy-mode=dark $B/ar/dashboard
printf 'en bogus cookie    -> '; root -b 'gy-mode="><script>' $B/en/themes
echo "unknown locale /xx -> $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' $B/xx)"
echo "unknown page       -> $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' $B/en/nope)"
echo "cache headers      -> $(curl -sI $B/en/themes | grep -iE 'cache-control|x-nextjs' | tr -d '\r' | tr '\n' ' ')"
printf 'dark+accent cookie -> '; root -b 'gy-mode=dark; gy-accent=%235b3cc4' $B/en/themes
for i in 1 2 3; do echo "accent hit $i       -> $(curl -s -D - -o /dev/null -w '%{time_starttransfer}s' -b 'gy-mode=dark; gy-accent=%230f766e' $B/en/themes | grep -iE 'x-nextjs-cache|cache-control|s$' | tr -d '\r' | tr '\n' ' ')"; done
echo "internal path      -> $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' $B/dark/en/themes)"
echo "dark mode visible  -> $(curl -s -b gy-mode=dark $B/en/dashboard | wc -c) bytes of html, h1/heading text present: $(curl -s -b gy-mode=dark $B/en/dashboard | grep -c 'astryx-table')"
