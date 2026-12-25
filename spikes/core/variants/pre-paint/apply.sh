#!/bin/sh
# sh variants/pre-paint/apply.sh <name> — copy of the app in spikes/.work-<name> with the look segment replaced by a pre-paint script.
H="$(cd "$(dirname "$0")" && pwd)"; sh "$H/../../followup/copy.sh" "$1" >/dev/null || exit 1
W="$H/../../../.work-$1"
mv "$W/src/app/[look]/[locale]" "$W/src/app/[locale]" && rm -rf "$W/src/app/[look]" "$W/src/app/api"
cp -R "$H/overlay/." "$W/" && echo "ready: spikes/.work-$1"
