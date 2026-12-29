<p align="center">
  <img src="preview/telegraphium.png" width="128" alt="telegraphium 图标">
</p>

<h1 align="center">telegraphium</h1>

<p align="center">
  <a href="https://github.com/0xb3he7c7/forgeQQ">ForgeQQ</a> 主题，界面参考 Telegram for macOS。
</p>

<p align="center">
  <a href="#安装与更新">安装与更新</a> ·
  <a href="https://github.com/0xb3he7c7/telegraphium/archive/refs/heads/main.zip">下载源码</a> ·
  <a href="CHANGELOG.md">更新记录</a>
</p>

## 预览

![群聊：连续消息、管理员标记和表情回应](preview/P1.png)

![私聊：在线状态、引用回复和图片消息](preview/P2.png)

## 安装与更新

ForgeQQ 已经[内置 telegraphium](https://github.com/0xb3he7c7/forgeQQ/tree/main/plugins-stock/telegraphium)。在 **QQ 设置 → ForgeQQ - 插件管理 → 主题** 里启用，重启 QQ 即可。

单独更新时，[下载源码](https://github.com/0xb3he7c7/telegraphium/archive/refs/heads/main.zip)并解压，在插件管理页点「安装插件」，选中 [`telegraphium-main/theme`](theme/)，然后重启 QQ。

手动安装的版本优先于内置版。两者沿用同一个 ID `telegram-qq`。

### 好友关系

要在好友名片里显示添加时间、相识天数和共同群聊，请另外安装 [relations](relations/) 插件。它按需复用当前 QQ 账号的内置空间会话，向腾讯请求所选好友的关系信息。详情见[数据来源和边界](relations/README.md)。

### 窗口按钮

[窗口按钮对齐](mac-window/) 0.1.5 让你从「聊天」或「联系人」标题、群名右侧和左侧按钮下方的空白拖动窗口。搜索框、头像、工具按钮和列表分隔条保持原来的操作。

从源码安装时，需要 Apple Clang 和带开发头文件的 Node.js。在仓库根目录运行以下命令。

```sh
clang -O2 -fobjc-arc -bundle -undefined dynamic_lookup -framework AppKit -framework QuartzCore -framework CoreGraphics -I"$(node -p 'require("path").resolve(process.execPath,"../../include/node")')" mac-window/spacing.m -o mac-window/spacing.node
```

在「安装插件」里选择 `mac-window` 文件夹，启用后退出 QQ 并从 ForgeQQ 重新打开。如果包中已经包含适合本机的 `spacing.node`，可跳过编译。

### 群聊头像

会话列表优先显示本地头像。群聊摘要缺图且 QQ 提供了发言人的 QQ 号时，主题默认用该号码向腾讯的 `q1.qlogo.cn` 请求头像。

要关闭联网补图，把 [display.js](theme/display.js) 开头的 `allowTencentAvatars` 改成 `false`，再安装改过的 `theme` 文件夹。

## 本地样例

解压后用浏览器打开[聊天](preview/chat.html)、[联系人](preview/contacts.html)、[图片消息](preview/media.html)或[交互原型](preview/QQ-Telegram.html)。
