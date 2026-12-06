# PresenTwin implementation history

[简体中文](TODO.zh-CN.md)

These completed items describe earlier releases. The current storage model, setup and test commands are in the [README](README.md).

## Planning
- [x] Use vanilla JavaScript and browser APIs so the downloadable HTML file runs without a build or installation.
- [x] Keep project storage, the library and editor, and the two-window rendering bridge in separate source modules.
- [x] Use a retro instrument-panel design with a project library, illustrated covers, and an annotation desk.
- [x] Store projects and notes in IndexedDB and send visible page state from the presenter to a sandboxed audience view.

## Features to Implement
- [x] Project Management: Import, manage, and organize presentation items efficiently
- [x] Annotation Tools: Add, edit, and delete text annotations linked to presenter actions or presentation progress
- [x] Synchronization: Ensure real-time synchronization between presenter's annotated view and audience's view
- [x] Presentation Mode: Display two synchronized web pages for presenter and audience

## Deployment Considerations
- [x] Operating system compatibility uses one portable HTML file with no OS-specific executable or installation step. Jimmy will verify the Windows, macOS, and Linux matrix.
- [x] Browser compatibility targets modern Chrome, Firefox, Safari, and Edge using standard browser APIs. The automated workflow runs in Chrome, and Jimmy will verify the browser matrix.
- [x] Resolution Compatibility: The APP should work well across different screen resolutions and display settings (note that this is not for the presentation display, but for the APP interface itself)
- [x] Download and Installation: The APP should provide easy download and installation options for users - even a monkey could complete it by accidentally pressing some buttons.

## Documentation and Format
- [x] Extensibility: The APP should be designed to allow easy addition of new features, annotation types, and integration with other tools or services.
- [x] Documentation: The documentation should be in APP, a button in the APP leads to it.
- [x] Directory Structure: The whole project should have a clear and organized directory structure, making it easy for developers to navigate and understand the codebase.

## Testing
- [x] Unit Testing: Implement unit tests for individual components and modules to ensure they work as expected. (Skip the testing on different operating systems and different browsers, it will be tested by Jimmy)
- [x] Visual Validation: Visually check the UI and presentation output to ensure they appear correctly and as intended across different devices and screen resolutions.
- [x] Created and imported interactive presentations from `GraphWalker_IEEE.pdf` and `TRACE.pdf`, with seven seeded presenter notes. Verified note triggers, synchronized controls, and matching paper results in the audience window.
- [x] Removed temporary files and logs and kept both standalone case presentations in `examples/`.

## Project cards, on-page notes, and languages

- [x] Let users set the project cover, title, and description for any imported page. 允许用户为任意导入页面设置封面、标题和简介。
- [x] Place and drag private notes on the page in editing mode and read them in place during a presentation. 编辑时可在页面上放置和拖动批注，演示时可就地阅读。
- [x] Provide English and Simplified Chinese throughout the app, Field guide, and README. 应用界面、使用指南和 README 均提供英文和简体中文。
- [x] Verify arbitrary imports, note placement and privacy, saved projects, both languages, and the portable build. 验证不同页面的导入、批注定位与隐私、数据保存、双语界面及单文件版本。

## Editing and presenting modes

- [x] Edit all notes in a collapsible right sidebar, select and scroll to the matching entry from a page pin, and drag pins in editing mode.
- [x] Present with the sidebar and editing controls hidden and allow direct, independent note toggles.
- [x] Attach multiple expand or collapse operations to each note and preserve older projects and backups.
- [x] Verify both modes, operation persistence, audience privacy, and the bilingual portable build.

## Browser feedback

- [x] Keep one Field guide link and move language settings to left navigation.
- [x] Guide note setup through clicks, control changes, key presses and scrolling.
- [x] Verify the guided workflow, saved operations and portable build.

## Linked local presentations

- [x] Link a local HTML file or folder, reopen its current contents, and keep only source references, project details and annotations in the library and linked backups.
- [x] Mark broken note positions and operations in red with a warning beside the note number, and support repairing each one.
- [x] Collapse an open note and discard its unsaved edits when its heading or pin is clicked again.
- [x] Verify file changes, folder assets, reconnecting, backups, warning recovery and cancellation in the portable build.

## URL-linked presentations

- [x] Link, reopen, reconnect and back up an HTTP or HTTPS page by URL while storing its annotations locally.
- [x] Preserve relative web assets in the presenter and audience views and verify that changed targets show the existing repair warnings.
- [x] Test the live Jinming Wang homepage directly and run the portable build checks.

## Annotation storage and Git

- [x] Move bundled notes to dedicated annotation files and document where edits are saved.
- [x] Ignore test files and verify the portable build.

## Portable annotation backups

- [x] Connect a writable annotations folder and maintain one portable JSON file per project after saved changes.
- [x] Restore those files in a fresh library and document the manual download option.
- [x] Verify updating, reopening, write failure recovery, and the single-file build.

## Library sidebar feedback

- [x] Keep navigation labels inside the sidebar at the reported width and reuse the Import presentation button style.
- [x] Check the sidebar in both languages at desktop, tablet and phone widths.

## Note editor wording

- [x] Label the operation fields “Trigger” and “Action”.
