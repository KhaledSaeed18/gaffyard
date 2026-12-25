#!/bin/sh
# sh variants/tenant-host/apply.sh <name> — variants/pre-paint plus a tenant root param resolved from the host.
H="$(cd "$(dirname "$0")" && pwd)"; sh "$H/../pre-paint/apply.sh" "$1" || exit 1
W="$H/../../../.work-$1"
mkdir "$W/src/app/[tenant]" && mv "$W/src/app/[locale]" "$W/src/app/[tenant]/[locale]"
cp -R "$H/overlay/." "$W/"
