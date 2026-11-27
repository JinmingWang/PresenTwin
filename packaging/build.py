"""Build offline desktop installers from the checked-in starter library.

Requires Python 3.12+ (or 3.11 with tarfile extraction filters) with Pillow, and makensis for the Windows executable.
"""
import argparse
import hashlib
from pathlib import Path
import plistlib
import shutil
import subprocess
import tarfile
import tempfile
from urllib.request import urlopen
import zipfile

from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
VERSION = "3.13.18+20261124"
RUNTIMES = {
    "Windows": {
        "x64": ("x86_64-pc-windows-msvc", "a455077dd29dd8637b3ab6d745fc0a210d3504a0dd6bd31195ce1e11a81ec9ae"),
        "arm64": ("aarch64-pc-windows-msvc", "cacad3e38a40d320a9c0ef604efba46b3126239eeaa7cd4ad8765af9382d7e21")},
    "macOS": {
        "x64": ("x86_64-apple-darwin", "bb16e167ec9e38368118ce3e43ba2c7852fea2cdba16e1852555a8997747f78a"),
        "arm64": ("aarch64-apple-darwin", "296f0903cccda15a5c9d3d8393cd2204718aeffd9b095a00f812d75c7b1c0967")},
    "Linux": {
        "x64": ("x86_64-unknown-linux-gnu", "b56ceb4fc1d8f0c49b7bd4dc91cd176bad7b86a88b9fc509bae6b10b3ee36692"),
        "arm64": ("aarch64-unknown-linux-gnu", "300d388cef58ff23f101e1a41512dc51db9adae136b138c61af9ae1b1d9703a7")}}
BUILD_ID = "cpython-" + VERSION.replace("+", "-")


def runtime(cache, target, digest):
    name = f"cpython-{VERSION}-{target}-install_only_stripped.tar.gz"
    path = cache / name
    if not path.exists():
        url = "https://github.com/astral-sh/python-build-standalone/releases/download/" + VERSION.split("+")[1] + "/" + name
        with urlopen(url) as response, tempfile.NamedTemporaryFile(dir=cache, delete=False) as out:
            temporary = Path(out.name)
            shutil.copyfileobj(response, out)
        if hashlib.sha256(temporary.read_bytes()).hexdigest() != digest:
            temporary.unlink()
            raise ValueError(f"Unexpected checksum for {name}")
        temporary.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected checksum for {path}")
    return path


def prepare(resources, platform):
    payload = resources / "payload"
    shutil.copytree(HERE / "starter", payload)
    (payload / "settings.json").write_text('{\n  "projectFolder": "projects",\n  "language": "auto"\n}\n', encoding="utf-8")
    # Ship the two public examples. The live app directory can contain personal projects.
    for name in ("PresenTwin.html", "launcher.py", "LICENSE", "assets/presentwin.png",
                 "examples/QuadraticFormula.html", "examples/QuadraticFormula.zh-CN.html"):
        (payload / name).parent.mkdir(exist_ok=True, parents=True)
        shutil.copy2(ROOT / name, payload / name)
    with Image.open(payload / "assets/presentwin.png") as source:
        logo = ImageOps.pad(source.convert("RGBA"), (1024, 1024))
        if platform == "macOS":
            logo.save(payload / "assets/PresenTwin.icns")
        if platform == "Windows":
            logo.save(payload / "assets/PresenTwin.ico")
    if platform != "Debian":
        shutil.copyfile(HERE / "RUNTIME-NOTICES.txt", payload / "RUNTIME-NOTICES.txt")
    shutil.copy2(HERE / "install.py", resources)
    if platform in ("macOS", "Linux"):
        shutil.copy2(HERE / "install.sh", resources)
        (resources / "runtime-version").write_text(BUILD_ID, encoding="ascii")


def executable(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    path.chmod(0o755)


def build_debian(output):
    with tempfile.TemporaryDirectory() as work:
        tree = Path(work) / "debian"
        resources = tree / "usr/share/presentwin"
        prepare(resources, "Debian")
        desktop = tree / "usr/share/applications/PresenTwin.desktop"
        desktop.parent.mkdir(parents=True)
        desktop.write_text(
            "[Desktop Entry]\nType=Application\nName=PresenTwin\nTerminal=false\n"
            "Exec=/usr/bin/python3 -I -B /usr/share/presentwin/install.py --system-launch\n"
            "Icon=/usr/share/presentwin/payload/assets/presentwin.png\nCategories=Office;Presentation;\n",
            encoding="utf-8")
        control = tree / "DEBIAN/control"
        control.parent.mkdir()
        control.write_text(
            "Package: presentwin\nVersion: 1.0.0\nArchitecture: all\nSection: misc\nPriority: optional\n"
            "Maintainer: PresenTwin project <JinmingWang@users.noreply.github.com>\n"
            "Depends: python3 (>= 3.9), xdg-utils\nHomepage: https://github.com/JinmingWang/PresenTwin\n"
            "Description: Present interactive web pages with private annotations\n", encoding="utf-8")
        for path in tree.rglob("*"):
            path.chmod(0o755 if path.is_dir() else 0o644)
        target = output / "PresenTwin-Linux.deb"
        subprocess.run(["dpkg-deb", "-Zxz", "--root-owner-group", "--build", tree, target], check=True)


def build(platform, cache, output, compiler):
    if platform == "Debian":
        return build_debian(output)
    with tempfile.TemporaryDirectory() as temp:
        stage = Path(temp)
        if platform == "macOS":
            package = stage / "Install PresenTwin.app"
            resources = package / "Contents/Resources"
        elif platform == "Linux":
            package = stage / "Install PresenTwin"
            resources = package / "setup"
        else:
            resources = stage
        prepare(resources, platform)
        for arch, (target, digest) in RUNTIMES[platform].items():
            archive = runtime(cache, target, digest)
            if platform == "Windows":
                with tarfile.open(archive) as tar:
                    tar.extractall(resources / arch, filter="data")
            else:
                shutil.copyfile(archive, resources / (arch + ".tar.gz"))
        if platform == "Windows":
            shutil.copyfile(HERE / "setup.nsi", stage / "setup.nsi")
            target = output / "PresenTwin-Windows-Setup.exe"
            subprocess.run([compiler, "-V2", "-DOUTPUT=" + str(target), "-DVERSION=" + BUILD_ID, "setup.nsi"],
                           cwd=stage, check=True)
        elif platform == "macOS":
            executable(package / "Contents/MacOS/Install", '#!/bin/sh\nexec /bin/sh "$(dirname "$0")/../Resources/install.sh"\n')
            info = dict(CFBundleIdentifier="io.github.jinmingwang.PresenTwin.setup", CFBundleName="Install PresenTwin",
                        CFBundlePackageType="APPL", CFBundleExecutable="Install", CFBundleIconFile="PresenTwin.icns",
                        CFBundleVersion="1", CFBundleShortVersionString="1.0", LSUIElement=True)
            (package / "Contents/Info.plist").write_bytes(plistlib.dumps(info))
            shutil.copyfile(resources / "payload/assets/PresenTwin.icns", resources / "PresenTwin.icns")
            target = output / "PresenTwin-macOS.zip"
            with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
                for file in sorted(package.rglob("*")):
                    archive.write(file, file.relative_to(stage),
                                  compress_type=zipfile.ZIP_STORED if file.suffix == ".gz" else None)
        else:
            entry = package / "Install PresenTwin.desktop"
            shutil.copyfile(HERE / "Install.desktop", entry)
            entry.chmod(0o755)
            executable(package / "Install PresenTwin.sh", '#!/bin/sh\nexec /bin/sh "$(dirname "$0")/setup/install.sh"\n')
            target = output / "PresenTwin-Linux.tar.gz"
            with tarfile.open(target, "w:gz", compresslevel=1) as archive:
                archive.add(package, arcname=package.name)
        print(target, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    platforms = [*RUNTIMES, "Debian"]
    parser.add_argument("--platform", choices=platforms)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache/presentwin-packaging")
    parser.add_argument("--makensis", default="makensis")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    for platform in ([args.platform] if args.platform else platforms):
        build(platform, args.cache.resolve(), args.output.resolve(), args.makensis)
