#!/bin/sh
# The package manager and portable installers share the same per-user workspace.
set -eu
here=$(CDPATH='' cd -- "$(dirname "$0")" && pwd)
payload="$here/payload"
platform=$(uname -s)
case "$platform" in
    Darwin) root="$HOME/Library/Application Support/PresenTwin" ;;
    Linux) root="${XDG_DATA_HOME:-$HOME/.local/share}/PresenTwin" ;;
    *) echo "Unsupported desktop system." >&2; exit 1 ;;
esac
case "$(uname -m)" in
    x86_64|amd64) arch=x64 ;;
    arm64|aarch64) arch=arm64 ;;
    *) echo "PresenTwin requires an x64 or ARM64 computer." >&2; exit 1 ;;
esac

# Stage each update beside its destination, including a helper that is already running.
copy_file() {
    src=$1 dest=$2 mode=$3
    if [ -f "$dest" ] && cmp -s "$src" "$dest"; then return; fi
    mkdir -p "$(dirname "$dest")"
    temp=$(mktemp "$dest.tmp.XXXXXXXX")
    if cp "$src" "$temp" && chmod "$mode" "$temp" && mv -f "$temp" "$dest"; then return; fi
    rm -f "$temp"
    return 1
}

install_app() {
    for name in PresenTwin.html LICENSE GO-LICENSE.txt assets/presentwin.png; do
        copy_file "$payload/$name" "$root/$name" 644 || return 1
    done
    if [ ! -f "$root/settings.json" ]; then
        # Copy only missing starter files; settings.json completes the first installation.
        for name in examples/*.html examples/*.js examples/*.css examples/assets/* projects/projects.json projects/annotations/*.json; do
            [ -f "$root/$name" ] || copy_file "$payload/$name" "$root/$name" 644 || return 1
        done
        copy_file "$payload/settings.json" "$root/settings.json" 644 || return 1
    fi
}

# Expand starter globs against the packaged examples, regardless of launch directory.
cd "$payload"
install_app
helper="$here/helpers/$arch/presentwin"
if [ "${1:-}" = "--system-launch" ]; then
    exec "$helper" --workspace "$root"
fi
copy_file "$helper" "$root/presentwin" 755
if [ "$platform" = Darwin ]; then
    bundle="$HOME/Applications/PresenTwin.app/Contents"
    copy_file "$here/Launch.plist" "$bundle/Info.plist" 644
    copy_file "$payload/assets/PresenTwin.icns" "$bundle/Resources/PresenTwin.icns" 644
    copy_file "$here/Launch" "$bundle/MacOS/PresenTwin" 755
else
    menu="$(dirname "$root")/applications/PresenTwin.desktop"
    mkdir -p "$(dirname "$menu")"
    temp=$(mktemp "$menu.tmp.XXXXXXXX")
    # Exec arguments have both desktop-entry and command-line escaping.
    program=$(printf '%s' "$root/presentwin" | sed 's/[%]/%%/g; s/[\`"$\\]/\\&/g; s/\\/\\\\/g')
    icon=$(printf '%s' "$root/assets/presentwin.png" | sed 's/\\/\\\\/g')
    printf '[Desktop Entry]\nType=Application\nName=PresenTwin\nTerminal=false\nExec="%s"\nIcon=%s\nCategories=Office;Presentation;\n' "$program" "$icon" > "$temp"
    chmod 755 "$temp"
    mv -f "$temp" "$menu"
    desktop="$HOME/Desktop"
    if command -v xdg-user-dir >/dev/null 2>&1; then desktop=$(xdg-user-dir DESKTOP) || desktop="$HOME/Desktop"; fi
    if [ -d "$desktop" ] && [ "$desktop" != "$HOME" ]; then
        copy_file "$menu" "$desktop/PresenTwin.desktop" 755
        if command -v gio >/dev/null 2>&1; then gio set "$desktop/PresenTwin.desktop" metadata::trusted true 2>/dev/null || :; fi
    fi
fi
"$root/presentwin" </dev/null >/dev/null 2>&1 &
