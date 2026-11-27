// The guide follows the interface language. Project content keeps its author's wording.
function guideContent() {
  const sections = [
    [
      L('Import a web page', '导入网页'),
      L(
        '<p>Choose <b>Import presentation</b>. For a website, enter its HTTP or HTTPS address in <b>Page URL</b> and choose <b>Link URL</b>. The site must allow the browser to read its HTML. For a standalone local page, use <b>Link HTML file</b>. The project reads the current source each time you open it. If a page uses local images, scripts, or stylesheets, choose its folder and then its entry HTML file. Keep the linked assets inside that folder.</p>',
        '<p>选择<b>导入演示</b>，在<b>网页地址</b>中输入 HTTP 或 HTTPS 地址，点击<b>链接网址</b>。网站需要允许浏览器读取其 HTML。对于本地独立页面，选择<b>链接 HTML 文件</b>。每次打开项目时，应用都会读取当前来源。如果页面引用了本地图片、脚本或样式表，请选择整个文件夹，再指定入口 HTML 文件。引用的资源应放在所选文件夹内。</p>'
      )
    ],
    [
      L('Edit a project card', '编辑项目卡片'),
      L(
        '<p>The library uses the HTML title when available and otherwise uses the filename. An HTML description can supply the initial summary. Open the card’s <b>More options</b> menu and choose <b>Edit project details</b> to change the title or description. You can leave the description blank. Save the changes to update the card.</p>',
        '<p>项目库优先采用 HTML 标题。若页面没有标题，则使用文件名。页面提供的简介会成为卡片的初始简介。打开卡片的<b>更多操作</b>，选择<b>编辑项目信息</b>，即可修改标题、填写或清空简介。保存后即可看到新的项目卡片。</p>'
      )
    ],
    [
      L('Edit notes beside the page', '在页面旁编辑批注'),
      L(
        '<ol><li>Choose <b>Prepare</b>, then <b>Add note</b>. Click where you want the note to appear, for example beside a chart. Enter the text in the <b>Notes</b> sidebar on the right and save it.</li><li>Click a numbered pin to open the sidebar, select its note, and scroll the highlighted entry into view. Use that entry to edit the text or delete the note. Click the open heading or pin again to collapse it and cancel its unsaved changes. A red warning beside the number means the pin or an operation needs repair. Open the note, place the pin again or choose a new target for the highlighted operation, then save.</li><li>Drag a saved pin in editing mode to change the position where its text will appear during the talk.</li></ol>',
        '<ol><li>选择<b>准备</b>，再选择<b>添加批注</b>。在需要提示的位置单击，例如图表旁边。在右侧的<b>批注</b>侧栏中输入文字并保存。</li><li>单击页面上的编号标记即可打开侧栏。对应的批注会被选中并高亮，侧栏会滚动到该条目。可以在这里修改文字或删除批注，再次点击已打开的标题或标记可取消该条批注未保存的修改并收起。编号旁的红色警告表示位置或操作需要修复。打开批注，重新放置标记或为标红的操作选择目标，然后保存。</li><li>在编辑模式下拖动已保存的标记，即可调整演示时批注文字出现的位置。</li></ol>'
      )
    ],
    [
      L('Set the initial state and operations', '设置初始状态和触发操作'),
      L(
        '<p>For each note, choose whether it starts expanded or collapsed. Add an operation for each interaction that should change it. Choose the trigger and whether it expands or collapses this note. Remove individual operations as your talk changes. If one event matches several operations on a note, the last matching operation sets its state.</p><ul><li>Choose <b>Pick on page</b> and click the item you plan to use.</li><li>For a setting, choose <b>Set on page</b>. Move the slider, choose an option, tick a box or enter text. Choose <b>Use this setting</b>. A slider triggers when it reaches or passes that setting.</li><li>For scrolling, choose <b>Choose position</b>, scroll the page or a panel, then choose <b>Use this position</b>.</li><li>For a keyboard cue, press a key or choose one from the list.</li><li>For example, start a chart note collapsed. Add a click on the chart’s Show results button to expand it. Add a second click operation, pick the Next button, and set it to collapse the same note. The note stays beside the chart in both cases.</li></ul>',
        '<p>为每条批注设置初始展开或收起。如果某个交互应当改变批注的状态，就为它添加一项操作，指定触发条件以及展开或收起该批注的动作。以后也可以单独移除某项操作。同一事件匹配多项操作时，按列表顺序执行，最后一项决定该批注的状态。</p><ul><li>选择<b>在页面上选择</b>，点击演示时要用的项目。</li><li>选择<b>在页面上设置</b>，在页面上移动滑块、选择选项、勾选方框或输入文字，再选择<b>使用此设置</b>。滑块达到或超过选定位置时就会触发批注。</li><li>选择<b>选择滚动位置</b>，滚动页面或其中的面板，然后选择<b>使用这个位置</b>。</li><li>也可以按下一个键或从列表中选择按键。</li><li>例如，将图表旁的批注设为初始收起。添加一项点击操作，选中图表的“显示结果”按钮，让批注展开。再添加一项点击操作，选中“下一步”按钮，让同一条批注收起。两项操作使用不同的按钮，批注的位置仍在图表旁。</li></ul>'
      )
    ],
    [
      L('Present in two windows', '使用两个窗口演示'),
      L(
        '<p>Choose <b>Present</b>, allow the audience pop-up, and move it to the second display. The sidebar closes. In the presenter window, click a pin to open or fold just that note. Several notes can stay open beside different parts of the page. Your saved operations can also open and fold them during the talk.</p><p>The audience sees the page, including control changes and scrolling. Pins and notes stay in the presenter window. End the session to return to editing and change a note’s text, position, or operations.</p>',
        '<p>选择<b>开始演示</b>并允许打开观众窗口，将它移到第二块屏幕上。演讲者窗口会收起侧栏。单击一个编号标记，就能展开或收起对应的批注，其他批注保持各自的状态。可以同时阅读位于页面不同位置的多条批注，也可以通过已保存的操作自动展开或收起它们。</p><p>观众可以看到页面、控件变化和滚动位置。编号标记和批注文字仅在演讲者窗口中显示。结束演示即可返回编辑模式，修改批注文字、位置或触发操作。</p>'
      )
    ],
    [
      L('Switch languages', '切换语言'),
      L(
        '<p>In the library sidebar, or under <b>Workspace</b> beside <b>Library</b> in the editor, select English or 简体中文. Your choice also applies to this guide and is saved in this browser. Imported pages, project details, and note text stay in the language their author used.</p>',
        '<p>在文稿库侧栏，或编辑器左上角的<b>工作区</b>中选择简体中文或 English。使用指南会同步切换语言，浏览器会记住你的选择。导入的页面、项目资料和批注文字均保留作者使用的语言。</p>'
      )
    ],
    [
      L('Back up or move a project', '备份或迁移项目'),
      L(
        '<p>In the library sidebar choose <b>Annotation backups → Choose folder</b>. Select the annotations folder or its parent and allow write access. Existing projects get a JSON file each. Saved changes update that file. In another browser choose <b>Annotation backups → Restore from JSON</b> and select the files. Reconnect local source pages when prompted.</p><p>The library lives in this browser profile. From the project’s <b>More options</b> menu, choose <b>Export project</b> to save the source reference, card details and notes as JSON. For a local source, keep the original file or folder with this backup. URL projects reopen from the saved address. Each note keeps its position, initial state, and operations. Use <b>Import presentation</b> to restore it. Choose the local source again when prompted. Earlier projects and backups with a single trigger remain supported. Export important projects before moving the app file, clearing browser data, or switching browsers.</p>',
        '<p>在文稿库侧栏选择<b>批注备份 → 选择文件夹</b>，选中 annotations 文件夹或其上一级目录，并允许写入。每个项目会生成一个 JSON 文件，以后每次保存都会更新。在另一浏览器中选择<b>批注备份 → 从 JSON 恢复</b>，选中所需文件，再按提示重新连接本地来源。</p><p>项目库存放在当前浏览器配置中。从项目的<b>更多操作</b>中选择<b>导出项目</b>，即可将来源引用、卡片信息和批注保存为 JSON。本地项目还需保留原始文件或文件夹。网址项目可从保存的地址重新打开。每条批注的位置、初始状态和触发操作均会保存。要恢复项目，请通过<b>导入演示</b>选择该文件，再按提示重新连接来源。以前保存的项目和仅包含单个触发条件的旧版备份也可以继续使用。移动应用文件、清除浏览器数据或更换浏览器之前，请先导出重要项目。</p>'
      )
    ],
    [
      L('Page compatibility', '页面兼容性'),
      L(
        '<p>Use a single HTML document with CSS, JavaScript, or SVG. Folder import embeds local assets referenced by the markup or CSS, including classic scripts, stylesheets, images, and fonts. Bundle module dependencies, runtime requests, and responsive image sources into the page before import. Remote assets require a connection and permission from their server.</p><p>Imported pages run in an isolated frame with in-document navigation. Embedded sites, storage inside the imported page, shadow DOM, audio, and protected media need a presentation-specific integration. Readable canvas and video frames are sampled. CSS animation playback can vary between displays.</p>',
        '<p>演示应使用单个 HTML 文档，可包含 CSS、JavaScript 或 SVG。导入文件夹时，应用会嵌入 HTML 或 CSS 直接引用的本地资源，包括普通脚本、样式表、图片和字体。请在导入前将模块依赖、运行时请求的资源和响应式图片资源打包到页面中。使用远程资源需要网络连接和资源服务器的许可。</p><p>导入的页面在隔离的框架中运行，支持文档内导航。嵌入式网站、导入页面内部的浏览器存储、影子 DOM、音频和受保护媒体需要单独适配。应用通过采样同步可读取的画布和视频画面。CSS 动画在两块屏幕上的播放进度可能有所差异。</p>'
      )
    ]
  ];
  return tutorialManual(lessons(), language, false, GUIDE_IMAGES[language]) + sections
    .map(
      ([heading, body]) =>
        '<section class="doc-section"><h2>' + heading + '</h2>' + body + '</section>'
    )
    .join('');
}
