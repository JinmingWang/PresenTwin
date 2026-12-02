#!/bin/sh
# The package manager and portable installers share the same per-user workspace.
set -eu
here=$(CDPATH='' cd -- "$(dirname "$0")" && pwd)
payload="$here/payload"
platform=$(uname -s)
case "$platform" in
    Darwin) root="$HOME/Library/Application Support/PresenTwin"
        bundle="$HOME/Applications/PresenTwin.app/Contents"
        location_file="$bundle/Resources/install-location" ;;
    Linux) root="${XDG_DATA_HOME:-$HOME/.local/share}/PresenTwin"
        location_file="${XDG_CONFIG_HOME:-$HOME/.config}/PresenTwin/install-location" ;;
    *) echo "Unsupported desktop system." >&2; exit 1 ;;
esac
case "$(uname -m)" in
    x86_64|amd64) arch=x64 ;;
    arm64|aarch64) arch=arm64 ;;
    *) echo "PresenTwin requires an x64 or ARM64 computer." >&2; exit 1 ;;
esac

# Standalone setup always asks. The Debian menu reuses the location after first launch.
if [ -s "$location_file" ]; then
    IFS= read -r remembered < "$location_file"
    case "$remembered" in /*) root=$remembered ;; esac
fi

choose_location() {
    start=$root
    while [ ! -d "$start" ]; do start=$(dirname "$start"); done
    prompt="Install PresenTwin and its library in this folder?

$root"
    case "$picker" in
    macos)
        osascript - "$prompt" "$root" "$start" <<'APPLESCRIPT'
on run args
    try
        set answer to display dialog (item 1 of args) with title "Install PresenTwin" buttons {"Cancel", "Choose folder…", "Install"} default button "Install" cancel button "Cancel"
        if button returned of answer is "Install" then return item 2 of args
        set destination to choose folder with prompt "Select or create the PresenTwin installation folder" default location (POSIX file (item 3 of args))
        return POSIX path of destination
    on error number -128
        return ""
    end try
end run
APPLESCRIPT
        ;;
    zenity)
        answer=$(zenity --question --no-markup --title="Install PresenTwin" --text="$prompt" \
            --ok-label="Install" --cancel-label="Cancel" --extra-button="Choose folder…") || {
            [ "$answer" = "Choose folder…" ] || return 1
        }
        if [ "$answer" = "Choose folder…" ]; then
            zenity --file-selection --directory --title="Select or create the PresenTwin installation folder" --filename="$start/"
        else
            printf '%s\n' "$root"
        fi
        ;;
    kdialog)
        if kdialog --title "Install PresenTwin" --yes-label Install --no-label "Choose folder…" --yesnocancel "$prompt"; then
            printf '%s\n' "$root"
        else
            [ "$?" = 1 ] || return 1
            kdialog --title "Select or create the PresenTwin installation folder" --getexistingdirectory "$start"
        fi
        ;;
    terminal)
        printf 'PresenTwin installation folder [%s] (Enter to accept, Ctrl+C to cancel): ' "$root" >&2
        IFS= read -r answer || return 1
        printf '%s\n' "${answer:-$root}"
        ;;
    esac
}

if [ "${1:-}" != "--system-launch" ] || [ ! -s "$location_file" ]; then
    picker=terminal
    if [ "$platform" = Darwin ]; then
        picker=macos
    elif [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
        if command -v zenity >/dev/null 2>&1; then picker=zenity
        elif command -v kdialog >/dev/null 2>&1; then picker=kdialog
        elif [ ! -t 0 ] && command -v x-terminal-emulator >/dev/null 2>&1; then
            exec x-terminal-emulator -e /bin/sh "$here/install.sh" "$@"
        fi
    fi
    selected=$(choose_location) || exit 1
    [ -n "$selected" ] || exit 0
    case "$selected" in
        /|*'
'*|[!/]*) echo "Choose an absolute installation folder path." >&2; exit 1 ;;
    esac
    root=${selected%/}
fi

remember_location() {
    [ "${remembered:-}" != "$root" ] || return 0
    mkdir -p "$(dirname "$location_file")"
    temp=$(mktemp "$location_file.tmp.XXXXXXXX")
    printf '%s\n' "$root" > "$temp"
    mv -f "$temp" "$location_file"
}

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
copy_file "$helper" "$root/presentwin" 755
if [ "${1:-}" = "--system-launch" ]; then
    remember_location
    exec "$root/presentwin" --workspace "$root"
fi
if [ "$platform" = Darwin ]; then
    copy_file "$here/Launch.plist" "$bundle/Info.plist" 644
    copy_file "$payload/assets/PresenTwin.icns" "$bundle/Resources/PresenTwin.icns" 644
    copy_file "$here/Launch" "$bundle/MacOS/PresenTwin" 755
else
    menu="${XDG_DATA_HOME:-$HOME/.local/share}/applications/PresenTwin.desktop"
    mkdir -p "$(dirname "$menu")"
    temp=$(mktemp "$menu.tmp.XXXXXXXX")
    # Exec arguments have both desktop-entry and command-line escaping.
    program=$(printf '%s' "$root/presentwin" | sed 's/[%]/%%/g; s/[\`"$\\]/\\&/g; s/\\/\\\\/g')
    icon=$(printf '%s' "$root/assets/presentwin.png" | sed 's/\\/\\\\/g')
    printf '[Desktop Entry]\nType=Application\nName=PresenTwin\nTerminal=false\nExec=/usr/bin/env "%s"\nIcon=%s\nCategories=Office;Presentation;\n' "$program" "$icon" > "$temp"
    chmod 755 "$temp"
    mv -f "$temp" "$menu"
    desktop="$HOME/Desktop"
    if command -v xdg-user-dir >/dev/null 2>&1; then desktop=$(xdg-user-dir DESKTOP) || desktop="$HOME/Desktop"; fi
    if [ -d "$desktop" ] && [ "$desktop" != "$HOME" ]; then
        copy_file "$menu" "$desktop/PresenTwin.desktop" 755
        if command -v gio >/dev/null 2>&1; then gio set "$desktop/PresenTwin.desktop" metadata::trusted true 2>/dev/null || :; fi
    fi
fi
remember_location
"$root/presentwin" </dev/null >/dev/null 2>&1 &
