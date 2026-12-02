"""Cross-build PresenTwin's native helpers and offline installers.

Developer tools: Go 1.25+, Python with Pillow, NSIS for Windows and dpkg-deb
for Debian. The installed app uses the compiled helper and the system browser.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile
import zipfile
import tarfile

from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SYSTEMS = {"Windows": "windows", "macOS": "darwin", "Linux": "linux", "Debian": "linux"}
ARCHES = {"x64": "amd64", "arm64": "arm64"}
VERSION = "1.0.3"


def executable(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    path.chmod(0o755)


def compile_helper(system, arch, build):
    name = "presentwin.exe" if system == "windows" else "presentwin"
    binary = build / system / arch / name
    binary.parent.mkdir(parents=True, exist_ok=True)
    flags = "-s -w"
    if system == "windows":
        flags += " -H=windowsgui"
    env = dict(os.environ, GOOS=system, GOARCH=ARCHES[arch], CGO_ENABLED="0", GOTOOLCHAIN="local")
    subprocess.run(["go", "build", "-p", "4", "-trimpath", "-buildvcs=false", "-tags=nethttpomithttp2",
                    "-ldflags", flags, "-o", str(binary), "."], cwd=ROOT / "helper", env=env, check=True)
    return binary


def prepare(resources, platform, arches, build, go_root):
    payload = resources / "payload"
    shutil.copytree(HERE / "starter", payload)
    (payload / "settings.json").write_text('{\n  "projectFolder": "projects",\n  "language": "auto"\n}\n', encoding="utf-8")
    for name in ("PresenTwin.html", "LICENSE", "assets/presentwin.png",
                 "examples/showcase.html", "examples/showcase-zh.html",
                 "examples/style.css", "examples/story-copy.js", "examples/story.js"):
        (payload / name).parent.mkdir(exist_ok=True, parents=True)
        shutil.copy2(ROOT / name, payload / name)
    shutil.copytree(ROOT / "examples/assets", payload / "examples/assets")
    shutil.copyfile(go_root / "LICENSE", payload / "GO-LICENSE.txt")
    for arch in arches:
        shutil.copytree(build / SYSTEMS[platform] / arch, resources / "helpers" / arch)
    if platform in ("Windows", "macOS"):
        with Image.open(payload / "assets/presentwin.png") as source:
            logo = ImageOps.pad(source.convert("RGBA"), (1024, 1024))
            logo.save(payload / ("assets/PresenTwin.ico" if platform == "Windows" else "assets/PresenTwin.icns"))
    if platform != "Windows":
        shutil.copy2(HERE / "install.sh", resources)


def debian(output, arch, build, go_root):
    with tempfile.TemporaryDirectory() as work:
        tree = Path(work) / "debian"
        resources = tree / "usr/share/presentwin"
        prepare(resources, "Debian", [arch], build, go_root)
        desktop = tree / "usr/share/applications/PresenTwin.desktop"
        desktop.parent.mkdir(parents=True)
        desktop.write_text(
            "[Desktop Entry]\nType=Application\nName=PresenTwin\nTerminal=false\n"
            "Exec=/usr/share/presentwin/install.sh --system-launch\n"
            "Icon=/usr/share/presentwin/payload/assets/presentwin.png\nCategories=Office;Presentation;\n",
            encoding="utf-8")
        control = tree / "DEBIAN/control"
        control.parent.mkdir()
        control.write_text(
            f"Package: presentwin\nVersion: {VERSION}\nArchitecture: {ARCHES[arch]}\nSection: misc\nPriority: optional\n"
            "Maintainer: PresenTwin project <JinmingWang@users.noreply.github.com>\n"
            "Depends: xdg-utils\nRecommends: zenity | kdialog\nHomepage: https://github.com/JinmingWang/PresenTwin\n"
            "Description: Present interactive web pages with private annotations\n", encoding="utf-8")
        for path in tree.rglob("*"):
            path.chmod(0o755 if path.is_dir() or path.name in ("presentwin", "install.sh") else 0o644)
        name = "PresenTwin-Linux.deb" if arch == "x64" else "PresenTwin-Linux-arm64.deb"
        subprocess.run(["dpkg-deb", "-Zxz", "--root-owner-group", "--build", tree, output / name], check=True)


def mac_package(stage, package, resources, output):
    info = dict(CFBundleIdentifier="io.github.jinmingwang.PresenTwin", CFBundleName="PresenTwin",
                CFBundlePackageType="APPL", CFBundleExecutable="PresenTwin", CFBundleIconFile="PresenTwin.icns",
                CFBundleVersion="4", CFBundleShortVersionString=VERSION, LSUIElement=True)
    (resources / "Launch.plist").write_bytes(plistlib.dumps(info))
    executable(resources / "Launch", '#!/bin/sh\nset -eu\n'
               'IFS= read -r root < "$(dirname "$0")/../Resources/install-location"\n'
               'exec "$root/presentwin" --workspace "$root"\n')
    info.update(CFBundleIdentifier=info["CFBundleIdentifier"] + ".setup",
                CFBundleName="Install PresenTwin", CFBundleExecutable="Install")
    (package / "Contents/Info.plist").write_bytes(plistlib.dumps(info))
    executable(package / "Contents/MacOS/Install", '#!/bin/sh\nexec /bin/sh "$(dirname "$0")/../Resources/install.sh"\n')
    shutil.copyfile(resources / "payload/assets/PresenTwin.icns", resources / "PresenTwin.icns")
    with zipfile.ZipFile(output / "PresenTwin-macOS.zip", "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for file in sorted(package.rglob("*")):
            archive.write(file, file.relative_to(stage))


def package(platform, output, build, go_root, compiler):
    if platform == "Debian":
        for arch in ARCHES:
            debian(output, arch, build, go_root)
        return
    with tempfile.TemporaryDirectory() as temp:
        stage = Path(temp)
        app = stage / ("Install PresenTwin.app" if platform == "macOS" else "Install PresenTwin")
        resources = {"macOS": app / "Contents/Resources", "Linux": app / "setup", "Windows": stage}[platform]
        prepare(resources, platform, ARCHES, build, go_root)
        if platform == "Windows":
            shutil.copyfile(HERE / "setup.nsi", stage / "setup.nsi")
            names = {ARCHES[a].upper(): hashlib.sha256((resources / "helpers" / a / "presentwin.exe").read_bytes()).hexdigest()[:16]
                     for a in ARCHES}
            subprocess.run([compiler, "-V2", "-DVERSION=" + VERSION, "-DOUTPUT=" + str(output / "PresenTwin-Windows-Setup.exe"),
                            *[f"-D{k}={v}" for k, v in names.items()], "setup.nsi"], cwd=stage, check=True)
        elif platform == "macOS":
            mac_package(stage, app, resources, output)
        else:
            entry = app / "Install PresenTwin.desktop"
            shutil.copyfile(HERE / "Install.desktop", entry)
            entry.chmod(0o755)
            executable(app / "Install PresenTwin.sh", '#!/bin/sh\nexec /bin/sh "$(dirname "$0")/setup/install.sh"\n')
            with tarfile.open(output / "PresenTwin-Linux.tar.gz", "w:gz", compresslevel=9,
                              pax_headers={"comment": f"PresenTwin {VERSION}"}) as archive:
                archive.add(app, arcname=app.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--platform", choices=SYSTEMS)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    parser.add_argument("--makensis", default="makensis")
    args = parser.parse_args()
    platforms = [args.platform] if args.platform else list(SYSTEMS)
    systems = sorted({SYSTEMS[p] for p in platforms})
    go_root, host_os, host_arch = subprocess.check_output(["go", "env", "GOROOT", "GOHOSTOS", "GOHOSTARCH"], text=True).splitlines()
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        build = Path(temp) / "helpers"
        with ThreadPoolExecutor(max_workers=3) as pool:
            jobs = [pool.submit(compile_helper, s, a, build) for s in systems for a in ARCHES]
            for job in jobs:
                job.result()
        for arch, go_arch in ARCHES.items():
            if host_os in systems and go_arch == host_arch:
                binary = next((build / host_os / arch).iterdir())
                (ROOT / "build").mkdir(exist_ok=True)
                with tempfile.NamedTemporaryFile(dir=ROOT / "build", delete=False) as f:
                    local = Path(f.name)
                shutil.copy2(binary, local)
                local.replace(ROOT / "build" / binary.name)
        for platform in platforms:
            package(platform, args.output.resolve(), build, Path(go_root), args.makensis)
