<p align="center">
  <img src="assets/presentwin.png" width="224" alt="PresenTwin 图标">
</p>
<h1 align="center">PresenTwin</h1>

<p align="center">
  <strong>让互动网页成为演示文稿，让讲解提示出现在需要它的地方。</strong>
</p>
<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="https://github.com/JinmingWang/PresenTwin/archive/refs/heads/main.zip">源码 ZIP</a> · <a href="https://github.com/JinmingWang/PresenTwin/releases">发行版本</a>
</p>

PresenTwin 是一款在浏览器中使用的 HTML 网页演示工具。无论是互动课程、动态图表、产品演示还是网页原型，你都可以在演讲者窗口中操作页面，让独立的观众窗口同步展示内容。同时，把只有自己能看到的讲解提示贴在对应内容旁边，在演示过程中随时展开。在桌面版 Chrome 或 Edge 中打开应用文件夹里的 HTML 文件即可开始。

## 为什么用网页做演示？

传统演示工具擅长制作静态幻灯片，但内置格式和编辑方式也容易限制演示的表现力与互动性：想加入丰富的可视化、实时控件或自定义行为，往往难以制作，也不容易融入幻灯片。

网页提供了更自由的画布：HTML、CSS、JavaScript 和 SVG 可以在同一页面中结合设计、动画与交互。LLM 时代，更多人可以借助 AI 创建和修改美观、互动性强的网页，不必亲手编写每一行代码。PresenTwin 让这些网页更适合演示：保留网页的表现力，同时拥有独立的观众视图和贴合内容的私有讲稿。

| | 传统演示工具 | 使用 PresenTwin 的网页演示 |
| --- | --- | --- |
| 视觉与交互 | 容易受编辑器和幻灯片形式限制 | 使用 Web 技术设计视觉效果和交互 |
| 代码兼容 | 代码和自定义行为往往难以集成、维护 | 直接使用 HTML、CSS、JavaScript 和 SVG |
| 自定义功能 | 复杂交互可能需要变通或借助外部工具 | 可在页面中实现控件、可视化和自定义行为 |
| AI 辅助创作 | 专有格式和编辑器工作流不易与 AI 配合 | 可借助 AI 生成和修改网页代码，再导入演示 |
| 演示体验 | 演讲者功能取决于具体工具 | 独立观众视图，私有批注与页面内容关联 |

PresenTwin 本身不提供 AI 网页生成功能；你可以使用自己喜欢的工具制作页面，再将其导入。页面及资源的兼容性有一定限制，详见[页面兼容性](#页面兼容性)。

## 为互动网页演示而设计

- **双窗口，各司其职。** 在演讲者窗口操作网页，观众窗口同步展示页面内容、控件和滚动位置。投影或线上会议时，只需共享观众窗口。
- **讲稿贴近内容。** 将私有提示固定在对应内容旁边。演示时可以手动展开，也可以通过点击、控件值、按键或滚动位置触发。
- **导入自己的网页。** 支持链接 HTML 文件、包含本地资源的文件夹或公开网页网址。页面更新后仍可使用项目，并在需要时修复批注的位置和操作目标。
- **轻便、本地优先。** 应用、示例和指南可离线使用。项目目录和批注以 JSON 文件保存在应用文件夹内。
- **边用边学。** 内置互动示例和九节教程，帮助你快速上手。界面和指南均支持简体中文与英文。

| 演讲者窗口 | 观众窗口 |
| --- | --- |
| ![演讲者在互动的二次函数图旁看到私有批注。](assets/readme/presenter.zh-CN.png) | ![观众看到同步的图表和滑块，但看不到私有批注。](assets/readme/audience.zh-CN.png) |

中英文示例各有六章，按约二十分钟的课堂节奏设计。沿曲线追踪零点，让系数 *a* 穿过零，比较同一条抛物线的三种写法。移开色带看清配方时补回的面积，再用一道方程题和一道小球运动题检验理解。每条私有批注都写明要说的话，并在对应位置标出操作和停顿。

## 快速开始

选择与你的桌面系统对应的安装包。Windows、macOS 和 Linux 便携安装包会自动选择 x64 或 ARM64 本地程序，在浏览器中打开文稿库，并将批注保存到磁盘。安装可离线完成，无需安装语言运行环境。

| 系统 | 首次安装 | 以后启动 |
| --- | --- | --- |
| Windows | 运行 `PresenTwin-Windows-Setup.exe`。 | 开始菜单或桌面快捷方式 |
| macOS | 解压 `PresenTwin-macOS.zip`，打开 **Install PresenTwin.app**。 | 通过聚焦搜索，或在个人“应用程序”文件夹中打开 PresenTwin |
| Debian 或 Ubuntu | 使用系统软件安装器打开 `PresenTwin-Linux.deb`（x64）或 `PresenTwin-Linux-arm64.deb`（ARM64），点击**安装**。 | 应用菜单 |
| 其他 Linux 桌面系统 | 解压 `PresenTwin-Linux.tar.gz`，打开 **Install PresenTwin.desktop**。压缩包内也提供 `Install PresenTwin.sh`。 | 应用菜单或桌面快捷方式 |

独立安装包将应用安装在当前用户的目录中。Debian 安装包会添加系统级菜单入口，并在用户首次启动时创建个人文稿库。重新安装会更新程序，保留项目目录、批注和设置。首次打开未签名的安装包时，操作系统可能要求确认。

1. 打开 **PresenTwin**，即可看到两个示例项目。
2. 在文稿库找到**一元二次方程求根公式**，点击**演示**并允许浏览器打开观众窗口。可以先把两个窗口并排放置，正式演示时投影或共享观众窗口。
3. 完整授课可从**初识图像**开始，用绿色按钮逐步推进。要单独体验根的变化，选择**根**并点击**播放**。动画停在 *c* = 4 时，点击**揭示 Δ**，再播放到下一处。也可以来回拖动滑块，对比重根两侧的情况。

想一步步了解功能，可在文稿库选择**开始教程**，或阅读[可打印的中文指南](guides/tutorial.zh-CN.html)。

## 演示自己的网页

1. 选择**添加项目**，链接 HTML 文件、包含本地资源的文件夹或公开网页网址。如果选择文件夹，还需指定入口 HTML 文件。
2. 点击**准备 → 添加批注**，在要讲解的内容旁点一下，写下提示。拖动预览框带斜纹的角可调整大小。批注会自动保存。
3. 通过**添加操作**，设置点击、控件值、按键或滚动位置来展开或收起批注，也可在另一条批注展开或收起时触发。演示时也可以直接点击标记。
4. 选择**演示**，将观众窗口移到投影屏幕，或在会议中共享该窗口。

![准备界面展示系数 a 的图像，侧栏中可以编辑这段课堂讲稿。](assets/readme/prepare.zh-CN.png)

例如，移动滑块前先请学生预测图像变化；切换图表情景时提醒自己解释假设；或者在原型控件旁记录需要向观众提出的问题。

## 保存与迁移

安装后，`settings.json`、`PresenTwin.html` 和文稿库都保存在当前用户的数据目录下。Windows 使用 `%LOCALAPPDATA%\PresenTwin`，macOS 使用 `~/Library/Application Support/PresenTwin`，Linux 使用 `$XDG_DATA_HOME/PresenTwin`（通常为 `~/.local/share/PresenTwin`）。首次安装会创建独立文稿库。要沿用便携版文稿库，请把原有设置、项目文件夹和本地网页复制到此目录，并保留原有相对路径。

直接在 Chrome 或 Edge 中打开 `PresenTwin.html` 时，浏览器会请求文件夹访问权限。使用本地启动器即可直接打开文稿库。

应用先读取与 `PresenTwin.html` 同目录的 `settings.json`，再从配置的项目文件夹（默认为 `projects/`）读取 `projects.json`。通过**设置 → 项目文件夹**可切换目录。选择空文件夹会创建空文稿库。

在卡片的 **… → 编辑项目信息**中可修改标题、简介、HTML 路径或网址以及批注路径。HTML 路径相对于应用文件夹，批注路径相对于项目文件夹。批注会自动保存到对应的 JSON 文件。指定已有文件会载入其批注，指定新文件名会把当前批注复制到新文件。

迁移时，请连同设置、项目目录、批注和网页资源一起复制应用文件夹。在新电脑上重新连接文件夹外的网页来源。升级时，应用会将当前浏览器旧文稿库中的项目转换为本地文件。

每次打开项目时，PresenTwin 都会读取当前版本的来源。文件移动或网址变更后，可通过**… → 编辑项目信息**找回页面。如果标记或操作的目标发生变化，对应批注会标红；选择**重新放置**或重新选择操作目标即可。

## 页面兼容性

使用 HTML、CSS、JavaScript 和 SVG 编写的独立页面适合演示。导入文件夹时会读取 HTML 或 CSS 引用的本地资源；模块依赖和运行时请求的资源需要提前打包。公开网址需要联网，且网站须允许跨域读取（CORS）；应用获取页面时不会携带登录凭据。

演讲者页面在隔离框架中运行。PresenTwin 将可见文档内容和控件值复制到观众视图，移除副本中的可执行内容，并按屏幕尺寸缩放。嵌入网站、页面存储、Shadow DOM、音频和受保护的媒体等内容需要针对演示进行专门适配。可读取的画布和视频帧会被采样，CSS 动画在不同窗口中的播放可能存在差异。详情见应用内的**使用指南 → 页面兼容性**。

## 从源码构建

应用源码位于 [app/](app/)。修改[课程源码](examples/quadratic/)可更新中英文独立网页。要调整演讲内容，可分别编辑[两套讲稿](projects/annotations/)。在仓库根目录中使用 Node.js 20 或更高版本运行：

```sh
node scripts/build.mjs
node scripts/build.mjs --check
```

如需运行可选的本地测试套件，可使用 `node tests/model.test.cjs` 检查项目模型，使用 `node tests/file-library.cjs` 运行浏览器测试。浏览器测试需要 Playwright 和 Chromium，可通过 `PLAYWRIGHT_MODULE` 或 `CHROME_BIN` 指定已有的安装位置。

### 构建桌面安装包

构建 HTML 后运行 `python3 packaging/build.py`。构建机需要 Go 1.25+、Python 和 Pillow。构建 Windows 安装程序需要 NSIS 3（`makensis`），构建 Debian 包需要 `dpkg-deb`。工具会编译各平台的本地程序，将安装包写入 `dist/`。使用 `--platform Windows`、`--platform macOS`、`--platform Linux` 或 `--platform Debian` 可单独构建对应平台。安装包从 `packaging/starter/` 和两个示例 HTML 网页读取示例资料。

在 Linux 或 macOS 源码目录中运行 `cd helper && go build -o ../build/presentwin .` 即可编译本地程序。回到仓库根目录后，运行 `./build/presentwin --workspace .` 打开文稿库。在 Windows 上将输出文件名设为 `presentwin.exe`。
