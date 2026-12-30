#!/bin/sh
# Orbomi for Mac. In Terminal:  curl -fsSL https://getorbomi.web.app/install.sh | sh
# Downloads the latest Orbomi from its GitHub releases, checks it, puts it in Applications and opens it.
# No password, nothing else is installed or changed. To remove it: drag Orbomi from Applications to the Trash.
# IT teams can run it from their management tool, as root: it then installs for every user and opens nothing.
set -eu
APP="Orbomi"; FILE="Orbomi"; BASE="${ORBOMI_FROM:-https://github.com/Dastinio28/orbomi/releases/latest/download}"
say() { printf '%s\n' "$APP: $*"; }
stop() { printf '%s\n' "$APP: $*" >&2; exit 1; }
main() {
  [ "$(uname -s)" = Darwin ] || stop "this installer is for Mac. On Windows: https://getorbomi.web.app"
  major=$(sw_vers -productVersion | cut -d. -f1)
  [ "$major" -ge 12 ] || stop "a Mac with macOS 12 or later is needed. The web app works everywhere: https://orbomi.web.app"
  if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then arch=arm64; else arch=x64; fi
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  say "downloading the latest version..."
  curl -fsSL --retry 3 -o "$tmp/latest.json" "$BASE/latest-mac.json" || stop "can't reach the download. Check your connection and try again."
  curl -fL --retry 3 --progress-bar -o "$tmp/app.zip" "$BASE/$FILE-mac-$arch.zip" || stop "the download stopped. Please try again."
  want=$(plutil -extract "files.$arch.sha512" raw "$tmp/latest.json")
  got=$(openssl dgst -sha512 -binary "$tmp/app.zip" | base64 | tr -d '\n')
  [ "$want" = "$got" ] || stop "the download looks incomplete. Please try again."
  ditto -x -k "$tmp/app.zip" "$tmp/new"
  codesign --verify --deep --strict "$tmp/new/$APP.app" 2>/dev/null || stop "the download is damaged. Please try again."
  dir=/Applications; [ -w "$dir" ] || { dir="$HOME/Applications"; mkdir -p "$dir"; }
  if pgrep -x "$APP" >/dev/null 2>&1; then
    say "closing the version that is open..."; pkill -x "$APP" || true
    i=0; while pgrep -x "$APP" >/dev/null 2>&1 && [ $i -lt 50 ]; do sleep 0.2; i=$((i+1)); done
  fi
  if [ -e "$dir/$APP.app" ]; then mv "$dir/$APP.app" "$tmp/old.app" || stop "can't replace the version in $dir. Move it to the Trash, then try again."; fi
  mv "$tmp/new/$APP.app" "$dir/$APP.app" || { [ -e "$tmp/old.app" ] && mv "$tmp/old.app" "$dir/$APP.app"; stop "can't write in $dir."; }
  if [ "$(id -u)" -eq 0 ]; then say "installed in $dir."; else open "$dir/$APP.app"; say "installed in $dir and open. It's the small orb in the corner of your screen."; fi
}
main "$@"
