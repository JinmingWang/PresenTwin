// The guide follows the interface language. Project content keeps its author's wording.
function guideContent() {
  const sections = [
    [
      L('Present a showcase', '用示例开始演示'),
      L(
        '<ol><li>In <b>All projects</b>, find <b>Beyond the Slide</b> for English or <b>让演示动起来</b> for Chinese. Choose <b>Prepare</b>.</li><li>Choose <b>Present</b> and allow the audience window to open. Place the two windows side by side.</li><li>In the English showcase, select <b>Teaching</b>, open <b>Precision controls</b>, and choose <b>Cancellation</b>. Watch the combined wave flatten in both windows.</li></ol>',
        '<ol><li>在<b>全部项目</b>中找到中文版<b>让演示动起来</b>或英文版 <b>Beyond the Slide</b>，点击<b>准备</b>。</li><li>点击<b>开始演示</b>，允许浏览器打开观众窗口，将两个窗口并排放置。</li><li>在中文示例中选择<b>课堂</b>，展开<b>手动调节</b>，点击<b>反相叠加</b>。此时两个窗口中的合成波都会变成一条直线。</li></ol>'
      )
    ],
    [
      L('Add a web page', '添加网页'),
      L(
        '<p>Beside the <b>Projects</b> heading, choose <b>Add project</b>. Enter an HTML path relative to the app folder or a public HTTP(S) URL. You can also choose an HTML file or a source folder and its entry page. Local pages can use assets inside their source folder. A website must allow the browser to read its HTML.</p>',
        '<p>点击<b>项目</b>标题旁的<b>添加项目</b>，填写相对于应用文件夹的 HTML 路径或公开的 HTTP(S) 网址。也可以选择 HTML 文件，或选择来源文件夹并指定入口页面。本地页面可使用来源文件夹内的资源。网站需要允许浏览器读取其 HTML。</p>'
      )
    ],
    [
      L('Edit a project card', '编辑项目卡片'),
      L(
        '<p>Open the card’s <b>Info</b> to change the title, description, HTML path or URL, and annotation path. An existing annotation file opens with its saved notes. Enter a new filename to copy the current notes there.</p><p>On first open, the project uses the presenter’s page area with the note list closed. To change its width and height, open <b>Workspace → Project settings</b> in Prepare. The page and pins scale together when the available space changes.</p>',
        '<p>打开卡片上的<b>信息</b>，即可修改标题、简介、HTML 路径或网址以及批注路径。选择已有批注文件会载入其中的批注，填写新文件名会把当前批注复制到该文件。</p><p>首次打开时，项目使用演讲者窗口关闭批注列表后的页面尺寸。在准备模式的<b>工作区 → 项目设置</b>中可以修改宽度和高度。可用空间变化时，页面和标记会等比缩放。</p>'
      )
    ],
    [
      L('Edit notes beside the page', '在页面旁编辑批注'),
      L(
        '<ol><li>Choose <b>Prepare → Add note</b> and click beside the content you want to explain. Type in <b>Private note</b>. Your words appear beside the pin as you type.</li><li>Prepare shows each note in its saved <b>At start</b> state. Click a note heading to edit it. Use <b>Change note number</b> to move it. Choosing an occupied number advances the other notes at that number and above by one. To close gaps in the numbering, choose <b>Rearrange Note</b> in Prepare. Click the heading again to return to the list, or click another pin to switch notes. Drag the preview’s title bar to move the box around its pin. Drag the striped corner to resize it. You can also focus either handle and use the arrow keys. The presenter view uses the saved size and position.</li><li>Text, box size, pin position, and operations save automatically. Drag a pin to move it. Under <b>Pin placement</b>, choose <b>Follow element</b> to keep it attached to moving content. Choose <b>Fixed page position</b> to keep its page coordinates when a section expands. It still scrolls with the page. If a red warning appears, use <b>Place again</b> or choose a new operation target.</li></ol>',
        '<ol><li>选择<b>准备 → 添加批注</b>，在要讲解的内容旁单击。在<b>私有批注</b>中输入文字，即可在标记旁看到预览。</li><li>进入准备模式时，各批注按保存的<b>开始时</b>状态显示。点击批注标题可进行编辑。选择<b>修改批注编号</b>可重新编号，若编号已被使用，其他编号大于或等于它的批注会顺延一位。要消除编号空缺，点击准备界面的<b>整理批注编号</b>。再次点击标题返回列表，也可以点击其他标记切换批注。拖动预览框的标题栏可在标记附近移动批注框，拖动带斜纹的角可调整大小。也可以选中标题栏或斜纹角后用方向键调整。演示时会使用保存的位置和尺寸。</li><li>文字、批注框大小、标记位置和操作均会自动保存。拖动标记可改变位置。在<b>标记定位</b>中选择<b>跟随元素</b>，标记会随元素移动。选择<b>固定在页面位置</b>，展开内容时标记的页面坐标保持不变，滚动时标记随页面移动。如有红色警告，请<b>重新放置</b>标记或选择新的操作目标。</li></ol>'
      )
    ],
    [
      L('Set the initial state and operations', '设置初始状态和触发操作'),
      L(
        '<p>Choose the initial state of the note. Under <b>If</b>, choose the condition. Under <b>Do</b>, choose what happens when it matches. If several operations match the same event, the last matching operation decides the state.</p><ul><li>Pick a page item, button or checkbox on the page. For sliders, choose ≥ or &lt; and capture a threshold. For text or an option, capture the value to match.</li><li>Use <b>Content appears</b> or <b>Content disappears</b> for panels that open, close, get created or get removed. Pick an element or enter its CSS selector if it does not exist yet. These conditions track whether the page displays the content, even offscreen.</li><li>For scroll progress, choose <b>Scroll &lt;</b> or <b>Scroll &gt;=</b>, scroll the page or panel, and click <b>Use this position</b>. You can also choose a key or follow another note’s expanded or collapsed state.</li><li><b>Expand</b> and <b>Collapse</b> set the note’s state. <b>Alter</b> toggles it each time the condition becomes true. <b>Expand while true</b> starts by checking the condition, then expands and collapses the note as it changes. With a button or key, the note opens while it is held.</li></ul>',
        '<p>先选择批注的初始状态。在<b>条件</b>中选择何时触发，在<b>执行</b>中选择如何改变批注。同一事件匹配多项操作时，最后一项决定批注的状态。</p><ul><li>在页面上选择项目、按钮或复选框。对于滑块，选择 ≥ 或 &lt;，再设置阈值。对于文本或选项，记录要匹配的值。</li><li>面板的显示、隐藏、创建和移除可以使用<b>内容出现</b>或<b>内容消失</b>。在页面上选择元素，元素尚未创建时也可以输入 CSS 选择器。页面上已显示的内容即使滚出视口，仍视为显示。</li><li>对于滚动进度，选择<b>滚动 &lt;</b>或<b>滚动 &gt;=</b>，滚动页面或面板后点击<b>使用这个位置</b>。也可以选择按键，或指定另一条批注的展开或收起状态。</li><li><b>展开</b>和<b>收起</b>设置批注状态。<b>切换展开或收起</b>在条件每次成立时切换状态。<b>条件成立时展开</b>从演示开始就检查条件，成立时展开，失效时收起。用于按钮或按键时，按住即展开，松开即收起。</li></ul>'
      )
    ],
    [
      L('Present in two windows', '使用两个窗口演示'),
      L(
        '<p>Choose <b>Present</b>, allow the audience pop-up, and move it to the second display. Each session starts with a fresh copy of the project page. The sidebar closes. In the presenter window, click a pin to open or fold just that note. Several notes can stay open beside different parts of the page. Your saved operations can also open and fold them during the talk.</p><p>The audience sees the page, including control changes and scrolling. Pins and notes stay in the presenter window. End the session to return to editing and change a note’s text, position, or operations.</p>',
        '<p>选择<b>开始演示</b>并允许打开观众窗口，将它移到第二块屏幕上。每次开始演示时都会重新载入项目页面的初始状态。演讲者窗口会收起侧栏。单击一个编号标记，就能展开或收起对应的批注，其他批注保持各自的状态。可以同时阅读位于页面不同位置的多条批注，也可以通过已保存的操作自动展开或收起它们。</p><p>观众可以看到页面、控件变化和滚动位置。编号标记和批注文字仅在演讲者窗口中显示。结束演示即可返回编辑模式，修改批注文字、位置或触发操作。</p>'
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
  return sections
    .map(
      ([heading, body]) =>
        '<section class="doc-section"><h2>' + heading + '</h2>' + body + '</section>'
    )
    .join('');
}
