#!/usr/bin/env bash
set -euo pipefail
# Review plan by default. --apply changes account/files/service ONLY after operator approval.
mode=${1:---plan}
expected=${2:-}
[[ "$mode" == '--plan' || "$mode" == '--apply' ]] || { echo 'Usage: install-pi.sh --plan|--apply EXPECTED_COMMIT'; exit 2; }
root=$(git rev-parse --show-toplevel)
commit=$(git -C "$root" rev-parse HEAD)
[[ -n "$expected" && "$commit" == "$expected" ]] || { echo 'Supply the exact reviewed commit'; exit 2; }
[[ $(uname -m) == aarch64 && -f /etc/debian_version ]] || { echo 'Requires Debian ARM64; no changes performed'; exit 2; }
/usr/bin/node -e 'const [a,b]=process.versions.node.split(".").map(Number);if(a!==24||b<13)process.exit(1)'
[[ -x /usr/bin/node ]] || { echo 'Expected reviewed runtime at /usr/bin/node'; exit 2; }
git -C "$root" diff --quiet HEAD -- ticket-bot || { echo 'Bot source differs from reviewed commit'; exit 2; }
[[ -f "$root/ticket-bot/dist/main.js" && -d "$root/ticket-bot/node_modules/discord.js" ]] || { echo 'Build/check and locked npm ci required first, on ARM64'; exit 2; }
release="/opt/aeust-life/releases/$commit"
printf 'PLAN: create aeust-ticket system user; install reviewed Bot at %s; private DB directory; root-owned secret file; systemd unit. Does not register/start Bot.\n' "$release"
[[ "$mode" == '--apply' ]] || exit 0
[[ $EUID -eq 0 ]] || { echo 'Approved apply must run as root'; exit 2; }
[[ ! -e /opt/aeust-life/current && ! -L /opt/aeust-life/current && ! -e "$release" ]] || { echo 'Fresh install only; existing installation needs separate approved upgrade/rollback'; exit 2; }
[[ ! -e /etc/aeust-life/ticket-bot.env && ! -L /etc/aeust-life/ticket-bot.env ]] || { echo 'Existing secrets need separate operator review'; exit 2; }
[[ ! -e /etc/systemd/system/aeust-ticket.service ]] || { echo 'Refusing to overwrite installed service'; exit 2; }
if id aeust-ticket >/dev/null 2>&1; then echo 'Existing service account needs separate privilege review'; exit 2; fi
useradd --system --user-group --home-dir /var/lib/aeust-life --shell /usr/sbin/nologin aeust-ticket
[[ $(id -u aeust-ticket) -ne 0 ]] || exit 2
install -d -m 0755 "$release/ticket-bot"
cp -a "$root/ticket-bot/dist" "$root/ticket-bot/node_modules" "$root/ticket-bot/package.json" "$release/ticket-bot/"
chown -R root:root "$release"
install -d -m 0700 -o aeust-ticket -g aeust-ticket /var/lib/aeust-life
install -d -m 0750 -o root -g root /etc/aeust-life
if [[ ! -e /etc/aeust-life/ticket-bot.env ]]; then install -m 0600 -o root -g root /dev/null /etc/aeust-life/ticket-bot.env; fi
ln -s "$release" /opt/aeust-life/current
install -m 0644 -o root -g root "$root/ticket-bot/deploy/aeust-ticket.service" /etc/systemd/system/aeust-ticket.service
systemd-analyze verify /etc/systemd/system/aeust-ticket.service
systemctl daemon-reload
echo 'Installed only. Operator must populate secrets, approve guild registration and explicitly approve service start.'
