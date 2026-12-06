<p align="center">
  <img src="assets/presentwin.png" width="224" alt="PresenTwin logo">
</p>
<h1 align="center">PresenTwin</h1>

<p align="center">
  <strong>Turn interactive web pages into presentations, with your notes right where you need them.</strong>
</p>
<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="https://github.com/JinmingWang/PresenTwin/archive/refs/heads/main.zip">Source ZIP</a> · <a href="https://github.com/JinmingWang/PresenTwin/releases">Releases</a>
</p>

PresenTwin is a browser-based presentation tool for HTML pages. Present a lesson, interactive chart, demo, or prototype from a presenter window, while a separate audience window syncs everything on your presenter page. Pin private speaking notes beside the content they explain and bring them up as you interact. The app opens directly from its folder in desktop Chrome or Edge.

## Why present with the web?

Traditional presentation tools make static slides easy, but their built-in formats and editing models can put a low ceiling on what a presentation can express and how an audience can interact with it. Rich visualizations, live controls, and custom behavior can be awkward to build or fit into a slide.

The web offers a different canvas: HTML, CSS, JavaScript, and SVG can combine design, animation, and interaction in the same page. In the LLM era, more people can use AI to help create and refine attractive, interactive web pages without writing every line themselves. PresenTwin makes those pages practical to present: you keep the expressive power of the web and gain a separate audience view and private, contextual notes.

| | Traditional presentation tools | Web presentations with PresenTwin |
| --- | --- | --- |
| Visuals and interaction | Often constrained by the editor and its slide model | Design and interaction can be built with web technologies |
| Working with code | Code and custom behavior can be difficult to integrate or maintain | Work directly with HTML, CSS, JavaScript, and SVG |
| Custom features | Complex interactions may require workarounds or external tools | Build controls, visualizations, and behavior into the page |
| AI-assisted creation | Proprietary formats and editor workflows can be harder for AI to work with | AI can help generate and revise web code; import the resulting page |
| Presenting | Presenter tools depend on the application | Separate audience view, with private notes linked to the page |

PresenTwin does not generate pages with AI; use your preferred tools to create them, then import them. Compatibility depends on the page and its resources; see [Page compatibility](#page-compatibility).

## Built for presenting interactive pages

- **Two views, one presentation.** Operate the page in the presenter window while the audience window follows its content, controls, and scrolling. Project or share only the audience window.
- **Notes in context.** Pin private cues beside the content they explain. Open them manually or use clicks, control values, keypresses, and scroll positions to trigger them.
- **Bring your own page.** Import an HTML file, a folder with local assets, or a public page URL. Update the source as your presentation evolves and repair note targets if the page changes.
- **Portable and local-first.** The app, examples and guide work offline. The project catalog and notes are ordinary JSON files in the app folder.
- **Learn by doing.** Try a two-window presentation with *Beyond the Slide* or its Chinese counterpart, *让演示动起来*. The interface and guide are available in English and Simplified Chinese.

| Presenter window | Audience window |
| --- | --- |
| ![Presenter window with notes 8 and 9 open beside the dial and the two cancelling waves.](assets/readme/presenter.en.png) | ![Audience window showing the same waves and their flat sum.](assets/readme/audience.en.png) |

The [English showcase](examples/showcase.html) and [Chinese showcase](examples/showcase-zh.html) each contain six interactive scenes. Combine waves, compare two samples with the same mean, adjust a lamp, change a project schedule, explore a walking route, and take a chair apart. Each showcase includes 23 presenter notes in its own language.

## Get started

Choose the installer for your desktop. The Windows, macOS, and portable Linux installers select the native x64 or ARM64 helper automatically. The helper opens the library in your browser and saves annotations to disk. Setup works offline and requires no separate runtime installation.

| Desktop | Open once | Open PresenTwin afterwards |
| --- | --- | --- |
| Windows | Run `PresenTwin-Windows-Setup.exe`. | Start menu or Desktop shortcut |
| macOS | Extract `PresenTwin-macOS.zip` and open **Install PresenTwin.app**. | Spotlight or **PresenTwin** in your user Applications folder |
| Debian or Ubuntu | Open `PresenTwin-Linux.deb` (x64) or `PresenTwin-Linux-arm64.deb` (ARM64) in your software installer and choose **Install**. | Applications menu |
| Other Linux desktops | Extract `PresenTwin-Linux.tar.gz` and open **Install PresenTwin.desktop**. The archive also includes `Install PresenTwin.sh`. | Applications menu or Desktop shortcut |

The Windows, macOS, and portable Linux installers show the default installation folder. Accept it or choose another writable folder. On Debian and Ubuntu, the package manager installs the system files and each user chooses their installation folder on first launch. Reinstalling into the same folder preserves the project catalog, annotations, and settings. Unsigned builds may trigger an operating-system approval on first open.

1. Open **PresenTwin**. Its two example projects are ready to present.
2. On the **Beyond the Slide** card, choose **Prepare**. In the editor, click **Present** and allow the audience pop-up. Place the windows side by side, or share the audience window.
3. Select **Teaching**, open **Precision controls**, and choose **Cancellation**. The two waves cancel at 180°, and the audience sees their sum flatten. Choose **Reinforcement** to bring the waves back into phase.

Open the **Field guide** in the library sidebar for help with notes, operations, and project settings.

## Present your own page

1. Beside the **Projects** heading, choose **Add project** and link an HTML file, a folder of local assets, or a public page URL. For a folder, select its entry HTML file.
2. Choose **Prepare → Add note**, click beside the content you want to explain, and write your cue. Under **Pin placement**, choose **Follow element** to track moving content or **Fixed page position** to keep the pin at the same page coordinates. Drag the preview’s title bar to move the box around its pin. Drag the striped corner to resize it. Edits save automatically.
3. Choose **Add operation**. Under **Target**, pick the phase slider. Under **Condition**, choose **Value ≥** and enter 90. Under **Action**, choose **Expand**. The note opens when the slider reaches or crosses 90.
4. Choose **Present**, then move the audience window to a projector or share it in your meeting.

To move a note to a specific number, choose **Change note number** in that note. Choose **Rearrange Note** in Prepare to close gaps in the numbering.

In a linked folder, each page keeps its notes under its relative HTML path. Adding or removing other pages preserves that association. For older notes without a page, open the intended page and choose **Workspace → Assign older notes to this page**.

![The showcase in Prepare mode with the Add note button and a note count of zero.](assets/readme/prepare.en.png)

Try asking students to predict a graph before moving a slider, explaining assumptions as you switch a chart's scenario, or keeping feedback questions beside the controls of a prototype.

## Keep and move your work

The installed app keeps `settings.json`, `PresenTwin.html`, and the library together in the folder you choose during setup. The suggested folder is `%LOCALAPPDATA%\PresenTwin` on Windows, `~/Library/Application Support/PresenTwin` on macOS, and `$XDG_DATA_HOME/PresenTwin` (normally `~/.local/share/PresenTwin`) on Linux. A fresh installation starts with its own library. To use a previous portable library, copy its settings, project folder, and local source pages into this directory, preserving their relative paths.

If you open `PresenTwin.html` directly in Chrome or Edge, the browser asks for folder access. The local launcher handles file access itself.

The app reads `settings.json` beside `PresenTwin.html`, then opens `projects.json` in the configured project folder (default `projects/`). Choose **Settings → Project folder** to open another catalog. An empty folder starts an empty library.

Use **Info** to change a card’s title, description, HTML path or URL, and annotation path. Files inside the app folder use a path beginning with `./`. The desktop system picker shows the full path of an external file or folder entry. Reselect an older browser-linked source to record its full path. Annotation paths are relative to the project folder. Notes autosave directly to that JSON file. Pointing to an existing file loads its notes. Entering a new filename copies the current notes there.

On first open, PresenTwin saves the size of the presenter page with the note list closed. The page, pins, and note boxes scale together in Prepare and Present. To change the size, open **Workspace → Project settings** in Prepare or **Info** in the library. Enter a width and height in pixels, choose **1280 × 720 (16:9)**, or select **Use current window**, then save.

To move your work, copy the app folder with its settings, catalog, annotations and source pages. Reconnect any sources outside that folder on the new computer. To migrate the older IndexedDB library, open `PresenTwin.html` directly in the browser profile and at the file location previously used. Choose your workspace folder. After conversion, the desktop helper can open the resulting catalog and notes.

PresenTwin reads the current source each time you open a project. If a file moves or a URL changes, use **Info**. A red warning identifies changed pin or operation targets; use **Place again** or select a new target.

## Page compatibility

Standalone pages using HTML, CSS, JavaScript, and SVG are a good fit. In the desktop app, use **Choose source folder** for a multi-page talk and select its top-level entry. Chapters can navigate with relative links or JavaScript and load assets from the selected folder. In direct-browser mode, folder import embeds assets referenced in the entry HTML and CSS. Bundle other runtime dependencies for that mode. Public URLs require a connection and cross-origin read permission (CORS); requests do not include login credentials.

The presenter page runs in an isolated frame. PresenTwin copies visible document content and control values to the audience view, removes active content from the copy, and scales it to the display. Some content, including embedded sites, page storage, shadow DOM, audio, and protected media, needs presentation-specific integration. Readable canvas animations and video send new frames directly to the audience window. Playback depends on the device and display. Browsers without the required capture APIs use periodic snapshots. CSS animation timing can vary between displays. See **Field guide → Page compatibility** in the app for details.

## Build from source

The application lives in [app/](app/). The two showcase pages share their scripts, styles, and local assets in [examples/](examples/). Build the app and check the generated files from the repository root with Node.js 20 or later.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
```

On its first open, a source checkout initializes its writable settings and catalog from `packaging/starter/`. Keep personal changes in the workspace. Edit the starter to change the examples for future installations. Before updating an older Git checkout that tracked your working library, back up `settings.json`, `projects/`, and any externally stored source files.

To run the regression suite, install Go 1.25+ and use the following commands from the checkout.

```sh
npm ci
npx playwright install chromium
npm test
```

The suite checks the generated HTML, model, helper, and browser storage. On Linux it also builds the helper and runs two-window and upgrade tests in temporary workspaces. Set `CHROME_BIN` for a system Chrome executable or `PLAYWRIGHT_MODULE` for a preinstalled Playwright. On a graphical Linux desktop, set `PT_TEST_DESKTOP=1` to exercise the GTK shortcut. The optional ACS talk integration runs when `ACS_PRESENTATION_DIR` points to the talk’s presentation folder.

### Build desktop installers

Run `python3 packaging/build.py` after building the HTML. The build machine needs Go 1.25+, Python with Pillow, NSIS 3 (`makensis`) for Windows, and `dpkg-deb` for Debian. The packager compiles the helper for each target and writes the installers to `dist/`. Use `--platform Windows`, `--platform macOS`, `--platform Linux`, or `--platform Debian` for one target. The release examples come from `packaging/starter/` and the showcase pages and assets in `examples/`.

For a source checkout, build the helper with `cd helper && go build -o ../build/presentwin .` on Linux or macOS. From the repository root, run `./build/presentwin --workspace .`. On Windows, use `presentwin.exe` as the output filename.
