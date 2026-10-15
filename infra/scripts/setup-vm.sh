#!/usr/bin/env bash
# One-time setup for the TOPSPREP backend VM (Ubuntu 22.04 LTS, x86_64).
# Installs Docker, opens the firewall for SSH/HTTP/HTTPS, and switches the kernel to cgroup v1,
# which Judge0 1.13.1's isolate sandbox requires (docs/instructions/CODE-EXECUTION-JUDGE0.md §6).
#
#   sudo bash infra/scripts/setup-vm.sh
#
# Safe to re-run. Reboots are NOT automatic — the script tells you when one is needed.
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run as root: sudo bash $0" >&2
  exit 1
fi

arch="$(uname -m)"
if [[ "$arch" != "x86_64" ]]; then
  echo "ERROR: this VM is $arch. The judge0/judge0 image is published for amd64 only," >&2
  echo "so Judge0 cannot run here. Use an x86_64 VM (see docs/DEPLOYMENT.md §3)." >&2
  exit 1
fi

# shellcheck disable=SC1091
. /etc/os-release
if [[ "${ID:-}" != "ubuntu" || "${VERSION_ID:-}" != "22.04" ]]; then
  echo "WARNING: tested on Ubuntu 22.04 only; this is ${PRETTY_NAME:-unknown}. Continuing." >&2
fi

echo "==> Installing Docker Engine + Compose plugin"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker
if [[ -n "${SUDO_USER:-}" ]]; then
  usermod -aG docker "$SUDO_USER"
fi

echo "==> Firewall: allow SSH, HTTP, HTTPS"
if command -v ufw >/dev/null 2>&1; then
  ufw allow OpenSSH
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw allow 443/udp
  ufw --force enable
fi

echo "==> Swap: 2 GB if the VM has under 4 GB RAM and no swap yet"
# Judge0 server + workers, the API, Caddy and two Redis instances fit in ~1.5 GB, but a 2 GB VM
# (e.g. AWS t3.small on the Free plan) has no headroom for compile spikes. Swap avoids OOM kills.
mem_kb="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
if [[ "$mem_kb" -lt 4000000 ]] && ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Kernel: cgroup v1 for Judge0"
needs_reboot=0
if ! grep -q 'systemd.unified_cgroup_hierarchy=0' /etc/default/grub; then
  sed -i 's/^GRUB_CMDLINE_LINUX="\(.*\)"/GRUB_CMDLINE_LINUX="\1 systemd.unified_cgroup_hierarchy=0"/' /etc/default/grub
  update-grub
  needs_reboot=1
elif [[ "$(stat -fc %T /sys/fs/cgroup)" == "cgroup2fs" ]]; then
  needs_reboot=1
fi

echo
if [[ $needs_reboot -eq 1 ]]; then
  echo "DONE — now run: sudo reboot"
  echo "After reboot, confirm cgroup v1 with:  stat -fc %T /sys/fs/cgroup   (expect: tmpfs)"
else
  echo "DONE — cgroup v1 already active ($(stat -fc %T /sys/fs/cgroup)). No reboot needed."
fi
echo "Next: docs/instructions/PRODUCTION-DEPLOYMENT.md step 4 (create infra/.env.prod)."
