// The guide follows the interface language. Project content keeps its author's wording.
function guideContent() {
  const sections = [
    [
      L('Add a web page', '添加网页'),
      L(
        '<p>Choose <b>Add project</b>. Enter an HTML path relative to the app folder or a public HTTP(S) URL. You can also choose an HTML file or a source folder and its entry page. Local pages can use assets inside their source folder. A website must allow the browser to read its HTML.</p>',
        '<p>选择<b>添加项目</b>，填写相对于应用文件夹的 HTML 路径或公开的 HTTP(S) 网址。也可以选择 HTML 文件，或选择来源文件夹并指定入口页面。本地页面可使用来源文件夹内的资源。网站需要允许浏览器读取其 HTML。</p>'
      )
    ],
    [
      L('Edit a project card', '编辑项目卡片'),
      L(
        '<p>Open the card’s <b>… → Edit project details</b> to change the title, description, HTML path or URL, and annotation path. An existing annotation file opens with its saved notes. Enter a new filename to copy the current notes there.</p>',
        '<p>打开卡片上的<b>… → 编辑项目信息</b>，即可修改标题、简介、HTML 路径或网址以及批注路径。选择已有批注文件会载入其中的批注，填写新文件名会把当前批注复制到该文件。</p>'
      )
    ],
    [
      L('Edit notes beside the page', '在页面旁编辑批注'),
      L(
        '<ol><li>Choose <b>Prepare → Add note</b> and click beside the content you want to explain. Type in <b>Private note</b>. Your words appear beside the pin as you type.</li><li>Click a pin or note heading to open or close its preview. Drag the striped corner to resize the box. You can also focus the corner and use the arrow keys. The note keeps its size during presentation.</li><li>Text, box size, pin position, and operations save automatically. Drag a pin to move it. If a red warning appears, use <b>Place again</b> or choose a new operation target.</li></ol>',
        '<ol><li>选择<b>准备 → 添加批注</b>，在要讲解的内容旁单击。在<b>私有批注</b>中输入文字，即可在标记旁看到预览。</li><li>点击标记或批注标题可打开或收起预览。拖动带斜纹的角可调整批注框的大小，也可选中它并按方向键。演示时会使用保存的尺寸。</li><li>文字、批注框大小、标记位置和操作均会自动保存。拖动标记可改变位置。如有红色警告，请<b>重新放置</b>标记或选择新的操作目标。</li></ol>'
      )
    ],
    [
      L('Set the initial state and operations', '设置初始状态和触发操作'),
      L(
        '<p>For each note, choose whether it starts expanded or collapsed. Add an operation for each interaction that should change it. Choose the trigger and whether it expands or collapses this note. Remove individual operations as your talk changes. If one event matches several operations on a note, the last matching operation sets its state.</p><ul><li>Choose <b>Pick on page</b> and click the item you plan to use.</li><li>For a setting, choose <b>Set on page</b>. Move the slider, choose an option, tick a box or enter text. Choose <b>Use this setting</b>. A slider triggers when it reaches or passes that setting.</li><li>For scrolling, choose <b>Choose position</b>, scroll the page or a panel, then choose <b>Use this position</b>.</li><li>For a keyboard cue, press a key or choose one from the list.</li><li>To open Note 2 when Note 1 closes, add an operation to Note 2. Choose <b>Another note changes</b>, select Note 1, set <b>When</b> to <b>Collapsed</b>, and set <b>Action</b> to <b>Expand</b>. Choose <b>Any</b> as the source to respond to any other note. This follows manual and automatic changes during the talk. Starting a presentation applies each note’s initial state.</li><li>For example, start a chart note collapsed. Add a click on the chart’s Show results button to expand it. Add a second click operation, pick the Next button, and set it to collapse the same note. The note stays beside the chart in both cases.</li></ul>',
        '<p>为每条批注设置初始展开或收起。如果某个交互应当改变批注的状态，就为它添加一项操作，指定触发条件以及展开或收起该批注的动作。以后也可以单独移除某项操作。同一事件匹配多项操作时，按列表顺序执行，最后一项决定该批注的状态。</p><ul><li>选择<b>在页面上选择</b>，点击演示时要用的项目。</li><li>选择<b>在页面上设置</b>，在页面上移动滑块、选择选项、勾选方框或输入文字，再选择<b>使用此设置</b>。滑块达到或超过选定位置时就会触发批注。</li><li>选择<b>选择滚动位置</b>，滚动页面或其中的面板，然后选择<b>使用这个位置</b>。</li><li>也可以按下一个键或从列表中选择按键。</li><li>要在批注 1 收起时展开批注 2，请为批注 2 添加操作。选择<b>其他批注状态变化</b>，将<b>来源批注</b>设为批注 1，<b>触发时机</b>设为<b>收起</b>，<b>动作</b>设为<b>展开</b>。来源选择<b>任意</b>时，任意其他批注的对应状态变化都可以触发该操作。演示中，手动和自动引起的状态变化都会触发该操作。开始演示时，各条批注使用自己的初始状态。</li><li>例如，将图表旁的批注设为初始收起。添加一项点击操作，选中图表的“显示结果”按钮，让批注展开。再添加一项点击操作，选中“下一步”按钮，让同一条批注收起。两项操作使用不同的按钮，批注的位置仍在图表旁。</li></ul>'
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
        '<p>In the library sidebar, or under <b>Workspace</b> beside <b>Library</b> in the editor, select English or 简体中文. Your choice also applies to this guide and is saved in settings.json. Imported pages, project details, and note text stay in the language their author used.</p>',
        '<p>在文稿库侧栏，或编辑器左上角的<b>工作区</b>中选择简体中文或 English。使用指南会同步切换语言，选择会保存到 settings.json。导入的页面、项目资料和批注文字均保留作者使用的语言。</p>'
      )
    ],
    [
      L('Project files', '项目文件'),
      L(
        '<p>The local launcher opens your configured library directly. If you open PresenTwin.html in the browser yourself, choose the folder containing settings.json. <b>Settings → Project folder</b> selects the folder containing projects.json. The default is projects/. Each annotation path is relative to that folder. Changes to notes save directly to the corresponding JSON file.</p><p>To move your library, copy the app, settings, catalog, annotations, and local page assets together. Open the launcher in the copied app folder. Reconnect sources outside it through the project card.</p>',
        '<p>本地启动器会直接打开已配置的文稿库。如果自行在浏览器中打开 PresenTwin.html，请选择包含 settings.json 的文件夹。通过<b>设置 → 项目文件夹</b>可指定 projects.json 所在的目录，默认为 projects/。批注路径相对于该目录，批注修改会直接保存到对应的 JSON 文件。</p><p>迁移时，一并复制应用、设置、项目目录、批注和本地网页资源。在另一台电脑上，从复制后的应用文件夹运行启动器。对于文件夹外的来源，通过项目卡片重新连接。</p>'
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
