# telegraphium

[ForgeQQ](https://github.com/0xb3he7c7/forgeQQ) 的 macOS QQ 主题，界面参考 Telegram for macOS。

## 预览

**群聊**

![群聊中的连续消息、管理员标记和表情回应](preview/P1.png)

**私聊**

![私聊中的引用回复、图片和发送状态](preview/P2.png)

## 安装

ForgeQQ 已内置 telegraphium。打开 **QQ 设置 → ForgeQQ - 插件管理 → 主题**，启用后重启 QQ。

如需单独更新主题，按以下步骤安装。

1. [下载源码](https://github.com/0xb3he7c7/telegraphium/archive/refs/heads/main.zip)并解压。
2. 在插件管理页点「安装插件」，选择解压后的 [`theme`](theme/) 文件夹。
3. 确认 telegraphium 已启用，重启 QQ。

主题沿用旧版 ID `telegram-qq`。同一 ID 下，手动安装的版本优先于内置版。

### 窗口按钮

截图中左上角的三个窗口按钮由 [`mac-window`](mac-window/) 插件移到侧栏顶部。需要这个布局时，用「安装插件」单独选中 `mac-window` 文件夹，启用后重启 QQ。进入全屏或切换到紧凑布局时，按钮会回到默认位置。

按钮间距和窗口圆角还依赖 `spacing.node`。仓库只提供[源码](mac-window/spacing.m)，未编译时这两处可能与截图不同。

## 显示细节

- 群聊里，同一个人连续发言时，昵称和头衔只显示在第一条，头像跟在最后一条。跨天或遇到未读分隔线时重新分组。
- 私聊顶栏显示好友的在线状态。消息旁的双勾表示本机发送成功，无法据此判断对方是否已读。
- 会话列表优先用本地头像。群聊摘要缺图且能确定发言人的 QQ 号时，主题默认用该号码向腾讯的 `q1.qlogo.cn` 请求头像。要关闭联网补图，将 [display.js](theme/display.js) 开头的 `allowTencentAvatars` 改为 `false`，再安装 `theme` 文件夹。

## 相关链接

- [更新记录](CHANGELOG.md) · [ForgeQQ 内置版](https://github.com/0xb3he7c7/forgeQQ/tree/main/plugins-stock/telegraphium)
- 本地预览 · [聊天](preview/chat.html) · [联系人](preview/contacts.html) · [图片消息](preview/media.html) · [交互原型](preview/QQ-Telegram.html)

壁纸底纹及图片沿用原型中的素材，出处见[原型文件](preview/QQ-Telegram.html)。列表样式参考 [MSpring Theme](https://github.com/MUKAPP/mspring-theme/blob/v2.1.3/src/scss/_lists.scss#L171-L224)。
