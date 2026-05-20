#!/bin/sh
set -u

cd "$(dirname "$0")" || exit 1

printf '%s\n' "Stopping NexusECM containers..."
docker compose down
printf '\n%s\n' "NexusECM containers stopped."
printf '%s' "Press Enter to close..."
read _answer
