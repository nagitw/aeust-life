#!/usr/bin/env bash
set -euo pipefail
mode=${1:---plan}; target_sha=${2:-}; current_sha=${3:-}
[[ "$mode" == --plan || "$mode" == --apply ]] || exit 2
[[ "$target_sha" =~ ^[a-f0-9]{40}$ && "$current_sha" =~ ^[a-f0-9]{40}$ ]] || { echo 'Supply target and current reviewed SHA'; exit 2; }
base=/opt/aeust-life/releases
target="$base/$target_sha"
[[ $(realpath -- "$target") == "$target" && -f "$target/ticket-bot/dist/main.js" ]] || { echo 'Target is not an installed reviewed release'; exit 2; }
[[ $(readlink -f /opt/aeust-life/current) == "$base/$current_sha" ]] || { echo 'Current release mismatch'; exit 2; }
echo 'PLAN: switch code symlink only; retain DB, secrets and audit state; never automatically start Bot.'
[[ "$mode" == --apply ]] || exit 0
[[ $EUID -eq 0 ]] || exit 2
source "$(dirname "${BASH_SOURCE[0]}")/assert-stopped.sh"
assert_bot_stopped || { echo 'Service must be inactive/dead without pending jobs; stop with approval and take verified backup first'; exit 2; }
[[ ! -e /opt/aeust-life/current.rollback-pending && ! -L /opt/aeust-life/current.rollback-pending ]] || { echo 'Pending rollback needs review'; exit 2; }
ln -s "$target" /opt/aeust-life/current.rollback-pending
mv -T /opt/aeust-life/current.rollback-pending /opt/aeust-life/current
echo 'Code switched. No DB restore or service start performed; approve and verify before restarting.'
