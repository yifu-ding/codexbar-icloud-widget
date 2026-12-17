# CodexBar iCloud Widget

在 iPhone 桌面查看多个 AI 服务的已用额度和重置倒计时。Mac 上的 [CodexBar](https://github.com/steipete/CodexBar) 负责读取用量，iCloud Drive 同步摘要，iPhone 上的 [Scriptable](https://scriptable.app/) 负责显示。这是独立的配套工具。

| 尺寸 | 显示内容 |
| --- | --- |
| 小号 | 单个服务的已用百分比、进度条和读取时间，默认 Codex |
| 中号 | 7 行服务，按 5 小时、7 天和月额度并排显示 |
| 大号 / 点开脚本 | 增加进度条和重置倒计时，5 小时额度显示 `in 3h 42m` 或 `in 35m`，周和月额度显示 `in 2d 5h` 或 `in 3h` |

## 1. 准备 Mac 和 iPhone

- 两台设备使用同一 Apple 账户并开启 iCloud 云盘。iPhone 安装 Scriptable，允许它使用 iCloud，打开一次并在 iCloud 中新建一个临时脚本，以便创建 Scriptable 文件夹。
- Mac 安装 Python 3.9 或以上版本和 CodexBar。在 CodexBar 里配置要看的服务，并确保终端能执行 `codexbar`。Claude 使用 CLI 来源，需要先登录 Claude Code。只用一部分服务也可以。
- 先检查一个已登录的服务。示例输出可能包含账户信息，请勿公开粘贴。

```sh
python3 --version
command -v codexbar
codexbar usage --provider codex --json
```

## 2. 安装同步任务

有仓库访问权限时，在 Mac 终端执行以下命令。也可以在 GitHub 选 **Code → Download ZIP**，解压后进入项目目录，只执行最后一行。

```sh
git clone https://github.com/zihao-jing/codexbar-icloud-widget.git
cd codexbar-icloud-widget
python3 install.py
```

使用当前用户运行，无需 sudo 或 pip。安装器会把两个脚本复制到 `~/.local/share/aiusage-widget/`，注册登录自启任务 `local.aiusage.widget` 并立即启动。首次采集可能需要一两分钟。查看状态：

```sh
python3 -m json.tool ~/.local/share/aiusage-widget/status.json
```

`fresh` 列出最近一轮成功读取的服务。`widget` 和 `drive` 的 `ok` 表示已写入 Mac 上的 Scriptable 和 iCloud 云盘目录，手机可能还在同步。

## 3. 添加桌面小组件

1. 在 iPhone 打开 Scriptable，运行 **AI Usage**，确认能看到用量。
2. 长按主屏幕空白处，添加 **Scriptable** 小组件，推荐先用大号。
3. 长按小组件 → **编辑小组件**，将 **Script** 设为 **AI Usage**，**When Interacting** 选 **Run Script**。点按即可重新读取已同步的摘要。
4. 小号可在 **Parameter** 填下表中的名称。留空或拼写不匹配时显示 Codex。

| Parameter | 服务 |
| --- | --- |
| `Codex` | OpenAI Codex |
| `Claude` | Claude Code |
| `AGY Gemini` | Antigravity 的 Gemini 额度 |
| `AGY 3P` | Antigravity 的第三方模型额度 |
| `ZenMux` | ZenMux |
| `Ali Plan` | 阿里 Token Plan |
| `Volc Plan` | 火山引擎 Agent 订阅 |

只展示 CodexBar 返回且能识别的额度窗口。横线表示未获取该窗口。

## 如何看颜色

百分比和进度条长度显示实际已用额度。颜色按本周期截至采集时的平均消耗速度，估算重置时的累计用量。例如，周期过半时已用 45%，预计到重置时会用掉 90%，显示黄色的 45%⁻。

| 颜色 | 预计用量 | 含义 |
| --- | --- | --- |
| 绿色 | 低于 80% | 额度充裕 |
| 黄色 ⁻ | 80% 至不足 100% | 预计有余量 |
| 黄色（无上标） | 正好 100% | 预计刚好用完 |
| 黄色 ⁺ | 超过 100% 且不超过 120% | 预计提前用完 |
| 红色 | 超过 120% | 预计用量超过额度两成以上 |

预计用量 = 实际已用百分比 ÷ 周期已过比例。周期开始后的前 5% 按 5% 计算，减少刚重置时的波动。月额度使用 CodexBar 返回的周期分钟数。若缺少有效周期或重置时间已过，则不显示上标，按实际用量上色，低于 70% 为绿色，70% 至不足 90% 为黄色，90% 及以上为红色。

## 同步与排查

- **没有 AI Usage 脚本**。在“文件 → iCloud 云盘 → AI Usage”打开 `AI Usage.scriptable`，用 Scriptable 导入。若已有同名自定义脚本，请先改名。手动导入仍需要 Scriptable 的 iCloud 目录接收数据。
- **显示等待同步**。检查“文件 → iCloud 云盘 → Scriptable”中是否有 `ai-usage-v1.json`。若状态为 `pending`，检查 iCloud 设置并在 Scriptable 创建脚本。若为 `name conflict`，请移走冲突的同名脚本。也可在“AI Usage”文件夹查看 `用量.txt`。
- **时间没有变化**。Mac 登录且唤醒时，任务约每分钟检查一次，每约 5 分钟采集一次。iOS 自行安排小组件刷新，可能延迟 20 分钟以上。点按只重读文件，不会唤醒 Mac。倒计时在每次渲染时计算。
- **某项用量看起来没更新**。中、大号的时间表示整轮采集开始时间。单项失败时保留上次结果，离线时读取手机缓存。检查 `fresh`、CodexBar 登录状态及 `~/.local/share/aiusage-widget/errors.log`。
- **隐私**。脚本仅提取已用百分比、时间和状态，登录凭据由 Mac 上的工具管理。请勿共享用量文件夹。建议只在一台 Mac 上安装，避免同时写入。

## 更新与卸载

在仓库目录执行 `git pull --ff-only` 后重新运行 `python3 install.py`。ZIP 用户可下载新版再安装。更新会覆盖安装目录和 iCloud 中由本工具维护的脚本，个人修改请另存。

```sh
python3 install.py --uninstall
```

卸载只停止并移除登录任务。彻底清理时，可在 Finder 中移除 `~/.local/share/aiusage-widget/`、iCloud 云盘中的专用 AI Usage 文件夹，以及 Scriptable 中的 AI Usage 脚本和 `ai-usage-v1.json`。移除云端文件会同步影响其他设备。

## 离线测试

在项目目录运行 `python3 test_sync.py` 和 `node test.cjs`。测试使用模拟 CLI、临时目录和模拟 Scriptable 环境，无需登录。Node.js 仅用于测试。
