# PresenTwin

<img src="assets/presentwin.png" width="112" height="112" alt="Two facing profiles with a signal connecting their brains">

**English** · [简体中文](README.zh-CN.md)

PresenTwin turns an existing HTML page into a two-window presentation. Place private notes next to the material you will discuss. The audience window follows the page as you interact with it.

## Open PresenTwin

Open [PresenTwin.html](PresenTwin.html) in a desktop browser. On GitHub, use **Download raw file**, then double-click the downloaded file. The app, its Field guide, and both language versions of the quadratic formula lesson are included. You can also serve the same file from a static HTTP server.

Use the language selector in the library sidebar, or open **Workspace** beside **Library** in the editor. Choose **English** or **简体中文**. The browser remembers your choice. Imported pages, project titles, descriptions, and notes retain their original language.

## Beginner tutorial

Choose **Start tutorial** in the library. The nine lessons cover writing and repairing notes, giving a talk, sharing an audience window in Meet, Zoom or Teams, and using a projector. Practice notes last until you leave or restart the lesson. The **Field guide** contains the same steps. Open the [printable English guide](guides/tutorial.en.html) in a browser to read it offline or print it.

## Prepare and present

1. Open **Import presentation**. For a website, paste its full HTTP or HTTPS address into **Page URL** and choose **Link URL**. For a standalone local page, choose **Link HTML file**. For a page with local assets, choose **Link folder** and select the entry HTML file. PresenTwin reads the current source each time you open the project. You can also start with **The quadratic formula** in the library.
2. Check the project card. The title comes from the HTML title or filename, and the description is optional. Under **More options**, choose **Edit project details** to change the title or description.
3. Choose **Prepare**, then **Add note**, and click where you want the cue. Enter the text in the **Notes** sidebar on the right and save it. Click a numbered pin to reopen the sidebar and scroll to its highlighted, editable entry. Drag a saved pin to reposition it. Click the open note heading or pin again to discard that note’s unsaved edits and collapse it.
4. Choose the note’s initial state, expanded or collapsed. Choose **Add operation**. Pick an item on the page, change a setting and confirm it, press or select a key, or scroll to a spot and choose **Use this position**. Each operation expands or collapses that note. For example, pick a chart’s Show results button to expand a note and its Next button to collapse it. The pin can sit beside the chart, separately from either button.
5. Choose **Present**, allow the audience pop-up, and move it to the second display. The editing sidebar disappears. Click a pin to toggle its note in place. Each note works independently, so several can remain open at once. Page interactions can also trigger the saved operations. The audience sees the synchronized page. End the session to edit or move a note.

The **Field guide** in the app explains how to set up note operations, page compatibility, and backups in both languages.

## Keep your projects

The library stores notes, project details and a source reference in this browser’s IndexedDB. Each project’s saved annotations are in its `notes` array in the `projects` store of the `presentwin-library` database. When available, the browser remembers a read-only file or folder handle. If it needs permission again, approve read access. If the source moves or your browser asks you to select it again, use **Reconnect source** and choose the current file or folder.

Reopen a project to load changes from disk or the web. URL links need a connection and a site that allows the browser to read its HTML (CORS). The page is fetched without login credentials. If the address changes, use **More options → Reconnect source** to update it and keep your notes. A red note with a warning beside its number has a location or operation that can no longer be matched. Open it and use **Place again** for the pin or choose a new target or setting for the highlighted operation. Save the note to keep the repair.

Choose **Annotation backups → Choose folder** in the library sidebar to turn on automatic JSON backups. Select the existing `annotations/` folder beside `PresenTwin.html`, or its parent to create it. Allow write access. PresenTwin writes one `*.presentwin.json` file per project and updates that same file on each save, including after a rename. The bundled starter notes have their own file. Deleting a library project leaves its backup on disk.

In another browser, open **Annotation backups → Restore from JSON** and select one or more backup files. Each becomes a project in that browser. URL projects reopen from their saved addresses. For a linked local page, keep its original file or folder and reconnect it when prompted. If a browser asks for folder permission again, choose **Back up now** to retry pending writes.

**More options → Export project** saves the notes, project details and source reference as JSON. For a URL project, import the JSON to reopen the saved address and its notes. For a local project, also take the original file or folder and reconnect it. The built-in lesson and older projects with embedded pages still open and export with their page.

## How it works

PresenTwin has two stages. During preparation, the presenter imports a web page made with external tools and adds prompts to it. During presentation, the presenter controls the page in one window and the audience follows it in another. This workflow supports interactive pages built with ordinary web tools or generated with a language model.

The presenter page runs inside a sandboxed frame. The synchronization bridge copies its visible document and control values, removes active content, and sends updates to the audience window. The audience view uses the presenter’s viewport dimensions and scales to fit the second display. The presenter interface holds the private annotation layer.

## Source and development

| Location | Contents |
| --- | --- |
| `app/` | Library, note-placement tools and editing sidebar, import helpers, synchronization bridge, interface text, guide, styles, and page template |
| `examples/` | Standalone [quadratic formula lesson](examples/QuadraticFormula.html) and its [Chinese version](examples/QuadraticFormula.zh-CN.html) |
| `annotations/` | Bundled starter notes and, when selected as the backup folder, private per-project JSON backups |
| `scripts/build.mjs` | Builds the portable HTML file from the source and bundled examples |
| `tests/` | Local test suites, excluded from Git |
| [TODO.md](TODO.md) | Implementation checklist and platform acceptance testing assigned to Jimmy |

Choose **Present** on **The quadratic formula**. Click **Formula**. Press **Right Arrow (→)** once for the discriminant and again for the substitution. Each step has a private speaking cue. After the last cue, click **Roots**. Move the **Constant c** slider from 3 to 4 to 5 to see the parabola cross, touch, and clear the horizontal axis. Each case has a private speaking cue. The lesson works offline.

`app/model.js` defines project records, IndexedDB transactions, library filters, and note rules. Each note stores its initial state and operations. The presenter window tracks its current expanded state separately during a session. To add a trigger, extend `RULES`, implement its behavior in `ruleMatches`, and connect the corresponding event in `app/bridge.js`.

## Build and verify

Run from the repository root with Node.js 20 or later.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
```

If you have the local test files, run `node tests/model.test.cjs` for the model checks. For browser checks, install Playwright as a development tool and set up Chromium. The portable app runs without these development dependencies.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
```

Set `PLAYWRIGHT_MODULE` to use an existing Playwright installation and `CHROME_BIN` to use a particular Chrome executable. The browser test uses a fresh profile and removes temporary project files. To keep reference screenshots, set `PT_SCREENSHOTS` to an existing output directory.
