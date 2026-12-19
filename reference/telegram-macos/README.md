# Telegram macOS 图标来源

telegraphium 0.4.60 使用 [TelegramMessenger/telegram-macos 13.3.0](https://github.com/TelegramMessenger/telegram-macos/tree/a222b65213e869dcd4e630eac5c46a90d0a61039) 提供的图标。原作者为 Telegram for macOS 贡献者，原项目附有 [GNU GPL v2](LICENSE)。ForgeQQ 和 telegraphium 是独立项目。

## 资源与处理

- [图标清单](icons.json) 记录 51 组 PNG 对应的按钮、原始文件路径以及原图和嵌入版本的 SHA-256。可在 [Assets.xcassets](https://github.com/TelegramMessenger/telegram-macos/tree/a222b65213e869dcd4e630eac5c46a90d0a61039/Telegram-Mac/Assets.xcassets) 取得其他分辨率。
- 2026 年 12 月 18 日的适配将 PNG 作为本地 CSS 图像或蒙版嵌入。打包时删去文本和拍摄信息等附加元数据，保留像素。颜色、尺寸、层叠和按钮状态由主题控制。完整的原始资源位于单独主题下载包的同名目录。
- 双勾参照 [ChatRightView](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/packages/ChatUI/Sources/ChatUI/ChatRightView.swift#L442-L459) 中两层图像的重叠位置，只代表 QQ 提供的本机发送成功状态。纸飞机、附件和通话等资源参考 [Appearance.swift](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/packages/TelegramTheme/Sources/TelegramTheme/Appearance.swift#L2153-L2172) 的选择。
- 上下滚动箭头参照 [generateChatScrolldownImage](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/packages/TelegramTheme/Sources/TelegramTheme/Appearance.swift#L1186-L1200) 的线条坐标转成 SVG。聊天和联系人沿用 [原版 TGS 动画](https://github.com/TelegramMessenger/telegram-macos/tree/a222b65213e869dcd4e630eac5c46a90d0a61039/Resources/tgs) 生成的帧图。
- 资料页参考 [generateProfileIcon](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/packages/TelegramTheme/Sources/TelegramTheme/Appearance.swift#L278-L291)，用蒙版从圆盘中减去原图，保留中间的白色图标。铃铛依照 [notificationIcon](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/packages/PeerInfoUI/Sources/PeerInfoUI/PeerInfoHeadItem.swift#L56-L59) 表示当前静音状态。
- 悬浮栏复用 Telegram 的 [联系人](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/Resources/tgs/tab_contacts.tgs)、[通话](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/Resources/tgs/tab_calls.tgs) 和 [聊天](https://github.com/TelegramMessenger/telegram-macos/blob/a222b65213e869dcd4e630eac5c46a90d0a61039/Resources/tgs/tab_chats.tgs) 动画。客户端使用离线透明蒙版，原始 TGS 路径见图标清单。
- QQ 的群应用、空间和手机传输等功能按语义选择相近图标。无法识别的控件沿用 QQ 原图。所有资源都保存在本地，页面显示时无需访问 Telegram。
