# DSH 插件 README 展示调研

调研日期：2026-11-06（北京时间）。本文是本次 README 与演示素材改版的设计依据，不是插件推荐榜单，也不验证这些插件的功能、安全性或安装兼容性。

## 取样与数据口径

先从 [GitHub 的 dsh-plugin topic（按 stars 排序）](https://github.com/topics/dsh-plugin?o=desc&s=stars)发现候选，再回到各仓库首页及 README 源码核对。下列 stars 是本次查询时 **GitHub 仓库页面显示的取整值**，不是精确 API 计数。浏览工具返回的是当日或近日抓取的页面；本机 GitHub API 请求未成功，因此不声称这些数据是同时刻实时快照。

取样保留有实际 DSH 插件入口的项目；不把 DeepSeek Harness 母项目、awesome 目录、通用 skill、带 DSH 适配的独立 MCP 产品和桌面客户端母仓库混进“原生插件高星榜”。样本不穷举整个市场，按下面顺序阅读不代表市场排名。TUI 正从挂载插件演进为独立入口应用，单独标注这一边界。

[第三方 ranking 页](https://getdshplugins.com/ranking)标明其样本是 2026-08-16 快照，不能直接替代本次仓库核验；市场索引适合发现候选，最终展示判断以仓库 README 为准。

## 七个样本

### 1. dsh-our-free-model · 63.2k

[仓库与 stars](https://github.com/Ebony-Vinyl/dsh-our-free-model) · [README 源码](https://raw.githubusercontent.com/Ebony-Vinyl/dsh-our-free-model/main/README.md)

开头是居中 SVG 图标、项目名、语言切换和少量状态徽章，随后直接说明使用收益。不是以视频作为首要入口。

可借鉴：第一句话让读者知道“装它能解决什么”。本项目应聚焦真实执行的验收证据与代码变化后的重验，不把指纹、定义哈希等内部术语塞入首段。

### 2. dsh-purge · 19.4k

[仓库与 stars](https://github.com/HunYiSage/dsh-purge) · [README 源码](https://raw.githubusercontent.com/HunYiSage/dsh-purge/master/README.md)

旧地址 YuJunZhiXue/dsh-purge 已重定向到 HunYiSage/dsh-purge。开头采用 720px SVG 横幅、居中标题、徽章和多语言入口，形成统一的首屏视觉层级。

可借鉴：横幅与内容宽度保持一致，语言切换容易找到。只参考展示结构，不复用其品牌、文案或素材。

### 3. dsh-market · 11.1k

[仓库与 stars](https://github.com/dsh-market/dsh-market) · [README 源码](https://raw.githubusercontent.com/dsh-market/dsh-market/main/README.md)

图标与一句话用途之后，紧跟真实界面截图 `assets/demo-en.png`，再给安装步骤。主要截图不是抽象功能图，读者能马上看到装好后的界面。

可借鉴：先展示结果，再解释机制。首屏之后尽快给出可复制的安装命令，并交代安装后到哪里使用。

### 4. dsh-TUI · 7.0k

[仓库与 stars](https://github.com/ccch1mneyyy/dsh-TUI) · [README 源码](https://raw.githubusercontent.com/ccch1mneyyy/dsh-TUI/main/README.md)

开头是 560px 动画 SVG 鲸鱼标识、语言切换及统一风格的徽章。当前 README 没有 `.gif` 或 `.mp4` 引用，不能把动画 SVG 描述成“录屏 GIF”。其定位正由挂载插件向自有入口与 composition root 演进。

可借鉴：动画可以建立识别度；本项目真正需要读清命令与验收结论，演示录屏应优先于装饰动画。

### 5. DeepSeek-Balance-Whale-Widget · 6.9k

[仓库与 stars](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget) · [README 源码](https://raw.githubusercontent.com/MeteorNOX/DeepSeek-Balance-Whale-Widget/main/README.md)

标题下即展示 `assets/DSH2.png`，先让用户看到挂件形态。README 中出现的 `rua.gif`、泡泡 GIF 是运行时资产说明，不能据此认定它有首屏演示 GIF 或视频。

可借鉴：用真实产品截图说明核心结果。长篇安装变体和进阶说明放在后面，避免首屏被细节占满。

### 6. dsh-pet · 5.7k

[仓库与 stars](https://github.com/PC2005-cloud/dsh-pet) · [README 源码](https://raw.githubusercontent.com/PC2005-cloud/dsh-pet/main/README.md)

同时提供 380px 实际运行截图与按动作分组的 160px GIF 预览，明确区分 GIF 预览和插件使用的透明视频资源。

可借鉴：动图只承担一个清晰信息任务，并写明预览与完整素材的关系。本项目适合一段精简的“失败 → 修复 → 通过 → 修改后过期”动图；没有必要模仿其大量 GIF 网格。

### 7. dsh-agent-teams · 2.7k

[仓库与 stars](https://github.com/NanmiCoder/dsh-agent-teams) · [README 源码](https://raw.githubusercontent.com/NanmiCoder/dsh-agent-teams/main/README.md)

首屏使用整宽 SVG hero，随后用短标题说明收益，再展示实际工作区截图 `assets/readme/workspace.png`。详细使用、验证与开发说明链接到独立文档。

可借鉴：产品故事与真实界面相互支撑；README 主路径简洁，命令参考和维护说明渐进展开。

## 对本项目的改版判断

以下是基于样本的设计推断，不是已经证明能提高 stars 的因果结论。

1. **先看懂，再看全。** 首屏用一句话定位与短 GIF，首次循环就让人看出真实测试失败、修复后重验、改代码使旧结论过期。完整视频承担整个操作流程。
2. **让封面说明为什么要点开。** 保持真实 DSH 界面，增加清晰的产品名、具体问题和播放提示；不要只放缩小后不可读的原始网页全屏截图。封面、GIF、视频标题使用同一叙事。
3. **安装入口前移。** 快速开始应紧接演示或在首屏提供跳转，给出安装命令、最小清单和三步操作。读者无需先读安全模型与完整命令表。
4. **把证据能力变成故事。** 视频的核心不是快速敲一串命令，而是“CSV 引号 bug → 原文失败报告 → Agent 修复 → 真实通过 → 人工项仍由人确认 → 修改代码使旧结果过期”。不能让剪辑暗示一个通过结果等于整个需求已完成。
5. **保留准确的边界。** 中英文说明均保留：确认清单与执行授权不同、人工结论仅由人确认、结果仅覆盖约定检查、运行受当前 shell 与权限规则约束。
6. **文档与演示分层。** 保留完整命令与工作原理，放在使用入门之后；源码安装、旧命令别名与技术细节可以折叠。重要限制不藏进折叠区域。

## 视频与 GIF 的实现约束

七个高星样本并不都用视频，也不能得出“高星都靠 GIF”的结论。这里选择短 GIF + 可点击封面 + 完整视频，是依据本项目需要展示连续验证过程作出的判断。

- GitHub README 的稳定基础形式是仓库内图片/GIF 与可点击的视频封面。当前已有 YouTube 链接与仓库 MP4，应保持下载入口，避免把 YouTube 作为唯一观看方式。
- 不把相对路径 MP4 文本链接当作已经内嵌的播放器，也不承诺任意 HTML `<video>` 会在 GitHub README 渲染。真正的 GitHub 上传附件与仓库文件是不同的托管路径。
- [GitHub 官方附件文档](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)支持 MP4/MOV/WebM，建议使用 H.264 以提高浏览器兼容性；其附件大小限制是免费计划视频 10MB、付费计划 100MB。不要把这个限制误用于 git 仓库内文件。
- GIF 要兼顾清晰与体积：只保留关键片段，稳定裁切掉无关区域，给关键结果足够停留时间；完整高清视频保留在 MP4。
- 视频可增加章节提示与字幕，但界面、命令、输出与修复过程必须来自真实录制。不要生成虚假的 DSH 界面或测试通过记录。
- 现有在线视频不会随本地 MP4 重新剪辑自动更新。若生成新版，应明确区分新版仓库视频与原版在线录屏，避免封面与目标内容错配。

## 本次不采用的做法

- 不堆未经授予的“官方推荐”“市场认证”徽章。
- 不借用其他仓库 stars、目录 stars 或母项目 stars 装饰本项目。
- 不复制其他作者的 GIF、截图、插画与视频。
- 不给短 GIF 配过量动作，不让封面遮住全部产品证据，不以纯品牌动画代替真实操作。

## 第二轮重构采纳方案

第二轮按“重新组织一个产品展示页”处理，不能只改标语、缩短首屏、换 GIF 和折叠命令表。2026-11-06 再次读取了 AgentTeams、Market、Purge 的 raw README；同时直接获取 AgentTeams 与 Purge 的 SVG 源码，并查看了 Market 的 `demo-en.png`。下面的组合是本项目的新设计，借鉴模块组织与视觉原则，不复用他人素材。

### 能具体指出出处的组合

- **AgentTeams → 分栏品牌 hero。** 其 `hero.svg` 是 1200×360 深色圆角横幅，左侧大产品名与收益句，右侧用成员与任务关系传达产品模型。本项目应建立自己的分栏 SVG：左侧 `dsh-done-check`、`Done needs evidence.`，右侧用 `FAILED → VERIFIED → STALE` 状态卡传达验收随代码变化的过程。它是概念示意，不冒充实际宿主界面。
- **AgentTeams → 收益标题与能力结果配对。** 把现有长 Highlights 改为三个独立的产品模块：真实失败报告、由你确认的验收、会过期的证据。每项各有短收益句和真实局部截图；具体机制在下面解释。
- **Market → 真实效果优先、安装紧随。** 先给动图和可读的实际状态，再放安装及第一遍操作。其截图直接展示原生界面；本项目同样保留真实 DSH 会话，不把全部演示换成漂亮的假 UI。
- **Purge → 一致的品牌包装与导航。** 其横幅使用深色渐变、居中标题和底部亮色细线，README 另有目录。借鉴颜色与节奏的统一：hero、封面、章节卡共享视觉系统，正文给一行用途明确的跳转。不要复制其大段公告或徽章数量。

### 建议的完整阅读顺序

1. **品牌横幅。** 1200×360 的分栏 SVG；产品名、收益句与验收状态概念图同屏。语言入口单独一行，徽章只保留 CI、npm、MIT 与适配范围，不把 GIF 塞在横幅内部。
2. **观看／安装／清单／命令四个入口。** 居中短导航，让来安装的用户能跳过演示。
3. **“一个 CSV bug，三种结论”。** 独立大段落，整宽约 25–30 秒 GIF。说明这是同一真实会话的剪辑，展示失败原文、修复后的结果、改代码后的过期；加一行说明人工项仍由人确认。
4. **三个产品模块。** “测试报告有原文”“验收由你确认”“旧结果不会沿用”，每个模块配一张局部截图。GitHub 中用普通图片与短段落实现，避免依赖 README 不支持的自定义 CSS。
5. **第一次验收。** 安装命令、最小有效 YAML、三条分开发送的命令、第一次成功运行后能看到的状态。源码安装链接到维护文档。
6. **完整影片。** 独立 16:9 封面、新剪辑主视频、章节与原始视频入口。封面不再复用 GIF 首帧，使用左侧问题句与右侧真实证据局部；明确播放目标是新版还是原版。
7. **信任流。** `Agent drafts → You confirm → Shell runs → Evidence recorded → Edit invalidates`，结合简单 Mermaid 或自有 SVG。用箭头让人工确认与自动执行的边界一眼可见。
8. **“如何读验收结论”画廊。** 失败、自动通过但人工待确认、人工确认后状态、过期四个真实状态各给一个小标题、截图与下一步。替代只列状态名的说明。
9. **完整清单与命令参考。** YAML 字段、`watch` 范围、强制重验、证据详情、技术详情分别在这里解决；不要重复首屏收益句。
10. **适配与边界、开发、许可证。** 保留重要边界为可见正文，开发流程与技术历史通过独立文档链接承载。

落地时进一步控制 README 的长度：横幅采用 1200×400；三项收益并排展示，真实截图放在可展开的三状态证据画廊；最小 YAML、完整命令与技术规则移到双语使用指南。首次操作中的“预览 → 用户确认 → 执行”承担主页面的流程说明，不再另加一张重复的信任流图。以下媒体数据为实际成品。

### 重新制作媒体，而非只加字幕

实际采纳的主影片为 **64 秒、8 章、1080p**，使用已有真实会话重新编排，加入中文旁白和双语字幕。影片跟随一个问题的解决过程，而不是逐条念命令：

- **0–6 秒：完成，该由什么证明？ / THE QUESTION。** 用一般性问题引入验收。原录屏没有在失败检查之前出现 Agent 宣布完成，因此不把“它说完成了”当成这段会话的事实。
- **6–14 秒：先约定，怎样才算通过。 / AGREE。** 展示清单与具体自动命令，先看清验收内容。
- **14–21 秒：确认权，在你手里。 / YOUR DECISION。** 展示用户确认，明确 Agent 与用户的权限区别。
- **21–29 秒：失败原文，就是线索。 / THE EVIDENCE。** 展示真实失败与原文报告，给结论足够阅读时间。
- **29–37 秒：修好，再真正跑一次。 / FIX + RE-CHECK。** 区分 Agent 报告修复与实际重新执行；自动检查通过后仍保留人工待确认项。
- **37–45 秒：最后一项，需要你。 / HUMAN VERDICT。** 人工项由人给出结论，不把自动通过显示成全部完成。
- **45–55 秒：旧通过，不会永久有效。 / RESULTS EXPIRE。** 代码变化后，原人工结论需要重新验证；该镜头里的两项较新自动结果仍有效，字幕不声称全部结果过期。
- **55–64 秒：每句完成，都要有证据。 / YOUR NEXT TASK。** 产品名、安装命令、仓库地址，形成明确的下一步。

GIF 实际采用 **16 秒**预览，从同一真实会话提炼关键结果，不把全部命令压进动图。封面、GIF 与主片共享视觉系统，播放按钮、时长与题目对应 **1:04 新版影片**。品牌视觉采用暖黑、暖白、琥珀与薄荷色，录屏中 DSH 本身的红绿状态色保持原样；品牌横幅与真实录屏分工清晰。

### 验收标准

- 用户应能从最终页面直接指出新增的品牌 hero、三模块展示、状态画廊和首次验收流程，而不是只看到措辞变化。
- GIF 首次播放即能看懂“失败、重验、过期”，缩放到 GitHub 正文宽度后主要结论仍可读。
- 新视频与原视频在剪辑结构、章节节奏、局部放大及结尾引导上有实质区别；输出来源仍能追溯到真实录制。
- 中英文页面的模块顺序、图片、视频入口与技术事实保持一致，且所有链接在本次提交内容中可用。

## 最终风格决策：成熟开源项目

用户进一步明确采用“简洁品牌、真实操作、快速上手”。前述第二轮的电影式结构保留为探索记录，不能继续作为当前页面必须照搬的清单。最终采纳的重点回到以下三项：

- **简洁品牌。** 借鉴已核验的 [dsh-market README](https://raw.githubusercontent.com/dsh-market/dsh-market/main/README.md) 的简洁定位与少量徽章，以及 [AgentTeams README](https://raw.githubusercontent.com/NanmiCoder/dsh-agent-teams/main/README.md) 的明确产品名称和语言入口。品牌不抢占真实界面与安装说明的空间。
- **真实操作。** 主展示仍来自真实 DSH 会话，保留具体命令、失败输出与过期状态。参考 Market 的原生界面截图与 AgentTeams 的实际工作区截图，不以概念卡片充当产品截图，也不把未发生的“Agent 宣布完成”写进实录故事。
- **快速上手。** 新增 [examples/csv-export](../../examples/csv-export/README.md)，用户可用纯 Node.js 命令复制到独立临时 git 项目，不安装示例依赖。故意保留的 CSV 转义缺陷会真实失败，应用修复后通过，再用真实内容改动观察证据过期；人工项要求在目标表格应用中实际检查中文与多行备注，不能被演示脚本自动代为确认。

示例刻意建立独立 git 根目录：本插件从会话对应的 git 根读取清单，直接在主仓库运行子目录命令会误用主项目。示例脚本拒绝在主仓库执行修复、导出或制造过期，导出的 CSV 被临时项目 `.gitignore` 排除，避免生成演示文件本身让证据失效。

## 2026-11-25 复核与功能改动

这次选用可接入 DSH Discover 的 Awesome DSH 社区目录，按目录快照中 13,136 条记录的 `stars` 数值降序查看。该字段统计整个 GitHub 仓库获得的星标，包含母项目的用户。全目录前五依次为 Archify、dsh-our-free-model、Mole、Hindsight 和 OpenViking。下列样本与验收插件的具体使用场景最接近。[目录数据](https://awesome-dsh-plugin.com/catalog.json?v=438d3906) · [DSH 索引说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.md)

- **Mole** 在执行清理前给出预览，并能查看历史。本插件在确认前展示自定义超时和文件范围，新增 `/done-check 历史 2`，让用户能回看一次失败及修复后的重验。[Mole 的 DSH 集成](https://awesome-dsh-plugin.com/p/tw93/Mole--plugins-mole/)
- **LoopX** 在工作流与自动化分类按星标居首，按任务保存和读取验收证据。本插件的失败提示给出精确到检查项的重跑命令，并在并发会话中只接受仍持有该项执行权的运行结果。[LoopX 的 DSH 集成](https://awesome-dsh-plugin.com/p/loopx-project/loopx--packages-dsh-loopx-plugin/)
- **Archify** 列出对应版本的 DSH 验证记录和 npm 产物。本插件从生成的 npm 包验证安装、工具调用和权限拒绝，并在安装说明列出实际测试的 DSH 版本。[Archify 的 DSH 集成](https://awesome-dsh-plugin.com/p/tt-a1i/archify--integrations-deepseek-harness/)
