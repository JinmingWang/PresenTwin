<p align="center">
  <img src="assets/presentwin.png" width="224" alt="PresenTwin logo">
</p>
<h1 align="center">PresenTwin</h1>

<p align="center">
  <strong>Turn interactive web pages into presentations, with your notes right where you need them.</strong>
</p>
<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="https://github.com/JinmingWang/PresenTwin/raw/refs/heads/main/PresenTwin.html">Download the single-file app</a>
</p>

PresenTwin is a browser-based presentation tool for HTML pages. Present a lesson, interactive chart, demo, or prototype from a presenter window, while a separate audience window syncs everything on your presenter page. Pin private speaking notes beside the content they explain and bring them up as you interact. The app itself is a single HTML file: open it in a desktop browser to get started.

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
- **Portable and local-first.** The app, examples, and guide are bundled in one file and work offline. Projects live in your browser; export or back up their annotations as JSON.
- **Learn by doing.** A built-in interactive example and nine-lesson tutorial help you get started. The interface and guide are available in English and Simplified Chinese.

| Presenter window | Audience window |
| --- | --- |
| ![The presenter sees a private note beside an interactive quadratic graph.](assets/readme/presenter.en.png) | ![The audience sees the same graph and slider without the private note.](assets/readme/audience.en.png) |

In the built-in lesson, moving *c* from 3 to 4 brings two roots together and opens a private cue about the double root.

## Get started

1. Download [PresenTwin.html](https://github.com/JinmingWang/PresenTwin/raw/refs/heads/main/PresenTwin.html) and open it in a desktop browser.
2. In the library, choose **Present** on **The quadratic formula** and allow the audience pop-up. Place the windows side by side, or project or share the audience window.
3. In the presenter window, click **Roots** and move **Constant c** from **3 → 4 → 5**. Watch the graph change and the corresponding private cues open.

For a guided walkthrough, choose **Start tutorial** in the library. You can also read the [printable English guide](guides/tutorial.en.html).

## Present your own page

1. Choose **Import presentation** and link an HTML file, a folder of local assets, or a public page URL. For a folder, select its entry HTML file.
2. Choose **Prepare → Add note**, click beside the content you want to explain, write your cue, and save.
3. Use **Add operation** to open or close a note on a click, control value, keypress, or scroll position. You can also click a pin manually during the presentation.
4. Choose **Present**, then move the audience window to a projector or share it in your meeting.

![The preparation view shows a numbered pin beside the formula and a private note in the sidebar.](assets/readme/prepare.en.png)

Try asking students to predict a graph before moving a slider, explaining assumptions as you switch a chart's scenario, or keeping feedback questions beside the controls of a prototype.

## Keep and move your work

Projects are stored in the current browser's IndexedDB. Choose **Annotation backups → Choose folder** and grant write access to keep an updated JSON backup for each project. Deleting a library project does not delete its backup. Use **Restore from JSON** or **More options → Export project** to move work to another browser. For local projects, keep the original HTML file or asset folder and reconnect it when prompted.

PresenTwin reads the current source each time you open a project. If a file moves or a URL changes, use **More options → Reconnect source**. A red warning identifies changed pin or operation targets; use **Place again** or select a new target and save.

## Page compatibility

Standalone pages using HTML, CSS, JavaScript, and SVG are a good fit. Folder import includes local assets referenced by HTML or CSS; bundle module dependencies and runtime requests first. Public URLs require a connection and cross-origin read permission (CORS); requests do not include login credentials.

The presenter page runs in an isolated frame. PresenTwin copies visible document content and control values to the audience view, removes active content from the copy, and scales it to the display. Some content, including embedded sites, page storage, shadow DOM, audio, and protected media, needs presentation-specific integration. Readable canvas and video frames are sampled, and CSS animation playback can vary between displays. See **Field guide → Page compatibility** in the app for details.

## Build from source

The app source is in [app/](app/), with standalone [examples](examples/) and separate [starter annotations](annotations/). With Node.js 20 or later, run from the repository root:

```sh
node scripts/build.mjs
node scripts/build.mjs --check
```

For the optional local test suites, run `node tests/model.test.cjs` for model checks and `node tests/browser.cjs` for browser tests. The browser suite requires Playwright and Chromium; set `PLAYWRIGHT_MODULE` or `CHROME_BIN` to use an existing installation.
