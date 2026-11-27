#!/bin/sh
# Finder and the Linux desktop entry invoke this from the extracted package.
set -eu
here=$(CDPATH='' cd -- "$(dirname "$0")" && pwd)
fail() {
    if [ "$(uname -s)" = Darwin ]; then
        /usr/bin/osascript -e 'on run args' -e 'display alert "PresenTwin setup" message (item 1 of args) as critical' -e 'end run' "$1"
    elif command -v zenity >/dev/null 2>&1; then
        zenity --error --title="PresenTwin setup" --text="$1"
    else
        printf '%s\n' "$1" >&2
    fi
    exit 1
}
case "$(uname -m)" in
    x86_64|amd64) arch=x64 ;;
    arm64|aarch64) arch=arm64 ;;
    *) fail "PresenTwin requires a 64-bit Intel, AMD or ARM computer." ;;
esac
work=$(mktemp -d "${TMPDIR:-/tmp}/presentwin-setup.XXXXXXXX")
trap 'rm -rf "$work"' 0
tar -xzf "$here/$arch.tar.gz" -C "$work" || fail "Could not unpack the PresenTwin runtime."
if ! "$work/python/bin/python3" -I -B "$here/install.py" "$work/python" "$(cat "$here/runtime-version")-$arch" >"$work/setup.log" 2>&1; then
    fail "$(cat "$work/setup.log")"
fi
