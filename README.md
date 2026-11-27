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
- **Learn by doing.** A built-in interactive example and nine-lesson tutorial help you get started. The interface and guide are available in English and Simplified Chinese.

| Presenter window | Audience window |
| --- | --- |
| ![The presenter sees a private note beside an interactive quadratic graph.](assets/readme/presenter.en.png) | ![The audience sees the same graph and slider without the private note.](assets/readme/audience.en.png) |

The English and Chinese editions each contain a six-chapter classroom lesson designed for about 20 minutes. Move a point to a root, sweep *a* through zero, and compare three forms of the same parabola. Separate coloured strips to complete a square, then use the formula to solve an equation and explain a ball’s flight. Each private note includes the words to say and the action to take while saying them.

## Get started

Choose the installer for your desktop. The Windows, macOS, and portable Linux installers select the native x64 or ARM64 helper automatically. The helper opens the library in your browser and saves annotations to disk. Setup works offline and requires no separate runtime installation.

| Desktop | Open once | Open PresenTwin afterwards |
| --- | --- | --- |
| Windows | Run `PresenTwin-Windows-Setup.exe`. | Start menu or Desktop shortcut |
| macOS | Extract `PresenTwin-macOS.zip` and open **Install PresenTwin.app**. | Spotlight or **PresenTwin** in your user Applications folder |
| Debian or Ubuntu | Open `PresenTwin-Linux.deb` (x64) or `PresenTwin-Linux-arm64.deb` (ARM64) in your software installer and choose **Install**. | Applications menu |
| Other Linux desktops | Extract `PresenTwin-Linux.tar.gz` and open **Install PresenTwin.desktop**. The archive also includes `Install PresenTwin.sh`. | Applications menu or Desktop shortcut |

The standalone installers install for your user. The Debian package registers a system-wide menu entry and creates a library for each user on first launch. Reinstalling updates the program and preserves your project catalog, annotations, and settings. Unsigned builds may trigger an operating-system approval on first open.

1. Open **PresenTwin**. Its two example projects are ready to present.
2. In the library, choose **Present** on **The quadratic formula** and allow the audience pop-up. Place the windows side by side, or project or share the audience window.
3. For the full lesson, start in **Introduction** and use the green button to advance each teaching step. To try the root demonstration directly, choose **Roots** and press **Play**. The motion stops at *c* = 4. Choose **Reveal Δ**, then **Play** again. Use the slider to revisit either side of the repeated root.

For a guided walkthrough, choose **Start tutorial** in the library. You can also read the [printable English guide](guides/tutorial.en.html).

## Present your own page

1. Choose **Add project** and link an HTML file, a folder of local assets, or a public page URL. For a folder, select its entry HTML file.
2. Choose **Prepare → Add note**, click beside the content you want to explain, and write your cue. Drag the striped corner of its preview to resize the box. Edits save automatically.
3. Use **Add operation** to open or close a note on a click, control value, keypress, scroll position, or when another note expands or collapses. You can also click a pin manually during the presentation.
4. Choose **Present**, then move the audience window to a projector or share it in your meeting.

![The preparation view shows the graph for coefficient a and its editable classroom script.](assets/readme/prepare.en.png)

Try asking students to predict a graph before moving a slider, explaining assumptions as you switch a chart's scenario, or keeping feedback questions beside the controls of a prototype.

## Keep and move your work

The installed app keeps `settings.json`, `PresenTwin.html`, and the library together in your user data directory. That directory is `%LOCALAPPDATA%\PresenTwin` on Windows, `~/Library/Application Support/PresenTwin` on macOS, and `$XDG_DATA_HOME/PresenTwin` (normally `~/.local/share/PresenTwin`) on Linux. A fresh installation starts with its own library. To use a previous portable library, copy its settings, project folder, and local source pages into this directory, preserving their relative paths.

If you open `PresenTwin.html` directly in Chrome or Edge, the browser asks for folder access. The local launcher handles file access itself.

The app reads `settings.json` beside `PresenTwin.html`, then opens `projects.json` in the configured project folder (default `projects/`). Choose **Settings → Project folder** to open another catalog. An empty folder starts an empty library.

Use **… → Edit project details** to change a card’s title, description, HTML path or URL, and annotation path. HTML paths are relative to the app folder. Annotation paths are relative to the project folder. Notes autosave directly to that JSON file. Pointing to an existing file loads its notes. Entering a new filename copies the current notes there.

To move your work, copy the app folder with its settings, catalog, annotations and source pages. Reconnect any sources outside that folder on the new computer. On upgrade, PresenTwin converts projects it finds in the previous browser library into local files.

PresenTwin reads the current source each time you open a project. If a file moves or a URL changes, use **… → Edit project details**. A red warning identifies changed pin or operation targets; use **Place again** or select a new target.

## Page compatibility

Standalone pages using HTML, CSS, JavaScript, and SVG are a good fit. Folder import includes local assets referenced by HTML or CSS; bundle module dependencies and runtime requests first. Public URLs require a connection and cross-origin read permission (CORS); requests do not include login credentials.

The presenter page runs in an isolated frame. PresenTwin copies visible document content and control values to the audience view, removes active content from the copy, and scales it to the display. Some content, including embedded sites, page storage, shadow DOM, audio, and protected media, needs presentation-specific integration. Readable canvas and video frames are sampled, and CSS animation playback can vary between displays. See **Field guide → Page compatibility** in the app for details.

## Build from source

The application lives in [app/](app/). Edit the [shared lesson source](examples/quadratic/) to change both standalone pages, or edit the [English and Chinese annotations](projects/annotations/) to change the speaking notes. With Node.js 20 or later, run from the repository root:

```sh
node scripts/build.mjs
node scripts/build.mjs --check
```

For the optional local test suites, run `node tests/model.test.cjs` for model checks and `node tests/file-library.cjs` for browser tests. The browser suite requires Playwright and Chromium; set `PLAYWRIGHT_MODULE` or `CHROME_BIN` to use an existing installation.

### Build desktop installers

Run `python3 packaging/build.py` after building the HTML. The build machine needs Go 1.25+, Python with Pillow, NSIS 3 (`makensis`) for Windows, and `dpkg-deb` for Debian. The packager compiles the helper for each target and writes the installers to `dist/`. Use `--platform Windows`, `--platform macOS`, `--platform Linux`, or `--platform Debian` for one target. The release examples come from `packaging/starter/` and the two bundled HTML lessons.

For a source checkout, build the helper with `cd helper && go build -o ../build/presentwin .` on Linux or macOS. From the repository root, run `./build/presentwin --workspace .`. On Windows, use `presentwin.exe` as the output filename.
