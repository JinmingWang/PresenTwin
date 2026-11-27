"""Install the bundled files into the current user's writable application folder."""
from pathlib import Path
import os
import plistlib
import shlex
import shutil
import subprocess
import sys
import tempfile

PAYLOAD = Path(__file__).resolve().parent / "payload"


def data_home():
    if sys.platform == "win32":
        return Path(os.environ["LOCALAPPDATA"]) / "PresenTwin"
    if sys.platform == "darwin":
        return Path.home() / "Library/Application Support/PresenTwin"
    return Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share") / "PresenTwin"


def write_file(path, content, mode=0o644):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        temporary = Path(stream.name)
    try:
        temporary.write_bytes(content)
        temporary.chmod(mode)
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def install_runtime(source, target):
    if target.is_dir():
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as work:
        staged = Path(work) / "python"
        shutil.copytree(source, staged, symlinks=True)
        try:
            staged.rename(target)
        except OSError:
            if not target.is_dir():
                raise


def install_payload(root):
    for name in ("PresenTwin.html", "launcher.py", "LICENSE", "assets/presentwin.png"):
        content = (PAYLOAD / name).read_bytes()
        target = root / name
        if not target.is_file() or target.read_bytes() != content:
            write_file(target, content)
    # Commit the default settings after all starter files exist. A retry can
    # finish an interrupted first install without overwriting an existing file.
    if not (root / "settings.json").exists():
        for group in ("examples", "projects"):
            for file in (PAYLOAD / group).rglob("*"):
                target = root / file.relative_to(PAYLOAD)
                if file.is_file() and not target.exists():
                    write_file(target, file.read_bytes())
        write_file(root / "settings.json", (PAYLOAD / "settings.json").read_bytes())


def desktop_arg(value):
    value = str(value).replace("%", "%%")
    for char in ('\\', '"', '`', '$'):
        value = value.replace(char, '\\' + char)
    return '"' + value.replace('\\', '\\\\') + '"'


def linux_shortcut(root, python):
    entry = ("[Desktop Entry]\nType=Application\nName=PresenTwin\n"
             "Comment=Open your local presentation library\nTerminal=false\nCategories=Office;Presentation;\n"
             f"Exec={desktop_arg(python)} -I -B {desktop_arg(root / 'launcher.py')}\n"
             f"Icon={root / 'assets/presentwin.png'}\n").encode()
    write_file(root.parent / "applications/PresenTwin.desktop", entry, 0o755)
    desktop = Path.home() / "Desktop"
    if shutil.which("xdg-user-dir"):
        result = subprocess.run(["xdg-user-dir", "DESKTOP"], capture_output=True, text=True)
        if result.returncode == 0 and result.stdout.strip():
            desktop = Path(result.stdout.strip())
    if desktop.is_dir() and desktop != Path.home():
        shortcut = desktop / "PresenTwin.desktop"
        write_file(shortcut, entry, 0o755)
        if shutil.which("gio"):
            subprocess.run(["gio", "set", str(shortcut), "metadata::trusted", "true"], capture_output=True)


def mac_shortcut(root, python):
    bundle = Path.home() / "Applications/PresenTwin.app/Contents"
    write_file(bundle / "Resources/PresenTwin.icns", (PAYLOAD / "assets/PresenTwin.icns").read_bytes())
    info = dict(CFBundleIdentifier="io.github.jinmingwang.PresenTwin", CFBundleName="PresenTwin",
                CFBundlePackageType="APPL", CFBundleExecutable="PresenTwin", CFBundleIconFile="PresenTwin.icns",
                CFBundleVersion="1", CFBundleShortVersionString="1.0", LSUIElement=True)
    write_file(bundle / "Info.plist", plistlib.dumps(info))
    script = "#!/bin/sh\nexec " + shlex.join([str(python), "-I", "-B", str(root / "launcher.py")]) + "\n"
    write_file(bundle / "MacOS/PresenTwin", script.encode(), 0o755)


def install(runtime, build_id):
    root = data_home()
    target = root / ".runtimes" / build_id
    install_runtime(runtime, target)
    write_file(root / "RUNTIME-NOTICES.txt", (PAYLOAD / "RUNTIME-NOTICES.txt").read_bytes())
    install_payload(root)
    if sys.platform == "win32":
        # NSIS registers native shell shortcuts after this process succeeds.
        write_file(root / "assets/PresenTwin.ico", (PAYLOAD / "assets/PresenTwin.ico").read_bytes())
        return
    python = target / "bin/python3"
    if sys.platform == "darwin":
        mac_shortcut(root, python)
    else:
        linux_shortcut(root, python)
    subprocess.Popen([python, "-I", "-B", root / "launcher.py"], cwd=root, start_new_session=True,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


if __name__ == "__main__":
    if sys.argv[1:] == ["--system-launch"]:
        root = data_home()
        install_payload(root)
        os.execv(sys.executable, [sys.executable, "-I", "-B", str(root / "launcher.py")])
    else:
        install(Path(sys.argv[1]), sys.argv[2])
