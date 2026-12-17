<p align="center">
  <img src="preview/telegraphium.png" width="128" alt="telegraphium 图标">
</p>

<h1 align="center">telegraphium</h1>

<p align="center">
  参考 Telegram for macOS 设计的 QQ 主题，基于 <a href="https://github.com/0xb3he7c7/forgeQQ">ForgeQQ</a>。
</p>

<p align="center">
  <a href="#安装与更新">安装与更新</a> ·
  <a href="https://github.com/0xb3he7c7/telegraphium/archive/refs/heads/main.zip">下载源码</a> ·
  <a href="CHANGELOG.md">更新记录</a>
</p>

## 预览

**群聊**　同一个人连续发言时，昵称和头衔只出现在第一条，头像放在最后一条。

![群聊中的连续消息、管理员标记和表情回应](preview/P1.png)

**私聊**　顶栏显示好友的在线状态，引用和图片预览保留在对话里。

![私聊中的引用回复、图片和发送时间](preview/P2.png)

## 安装与更新

ForgeQQ 已[内置 telegraphium](https://github.com/0xb3he7c7/forgeQQ/tree/main/plugins-stock/telegraphium)。在 **QQ 设置 → ForgeQQ - 插件管理 → 主题** 中启用，重启 QQ 后生效。

单独更新主题时，只需安装 [`theme`](theme/) 文件夹。

1. [下载源码](https://github.com/0xb3he7c7/telegraphium/archive/refs/heads/main.zip)并解压。
2. 在插件管理页点「安装插件」，选中 `telegraphium-main/theme`。
3. 确认 telegraphium 已启用，点「重启 QQ」。

手动安装的版本优先于内置版。主题 ID 沿用 `telegram-qq`。

### 窗口按钮（可选）

要把红、黄、绿三个按钮移到侧栏顶部，再用「安装插件」选择 [`mac-window`](mac-window/) 文件夹，启用后重启 QQ。全屏或紧凑布局下，按钮恢复默认位置。

截图中的按钮间距和窗口圆角还需要 `spacing.node`。仓库只提供[源码](mac-window/spacing.m)，需自行编译。

### 群聊头像

会话列表优先使用本地头像。群聊摘要缺少头像且能确定发言人的 QQ 号时，主题默认用该号码向腾讯的 `q1.qlogo.cn` 请求头像。

要关闭联网补图，将 [display.js](theme/display.js) 开头的 `allowTencentAvatars` 改为 `false`，再重新安装 `theme` 文件夹。

## 本地预览与素材

下载源码后，可用浏览器打开[聊天](preview/chat.html)、[联系人](preview/contacts.html)、[图片消息](preview/media.html)和[交互原型](preview/QQ-Telegram.html)。

壁纸底纹及图片的出处见[原型文件](preview/QQ-Telegram.html)。列表样式参考 [MSpring Theme](https://github.com/MUKAPP/mspring-theme/blob/v2.1.3/src/scss/_lists.scss#L171-L224)。
