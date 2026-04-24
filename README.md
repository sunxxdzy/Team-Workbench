# Team Workbench

这是一个给你自己用的本地 AI 团队工作台 MVP，产品思路参考了 `wanman.ai`，但我刻意只保留最值钱的那层：

- 目标输入
- `Run / Takeover` 双模式
- 多 Agent 面板
- `CORE / CHAT / ACTIVE / DONE / DELIVERABLES` 故事板
- 人类插话
- 交付物导出
- `Mock / Codex Local / OpenAI-compatible` 三种运行方式

## 为什么这样做

`wanman.ai` 真正让人想抄的，不是某个单独按钮，而是它把“目标 -> 团队推进 -> 产物沉淀 -> 人类修正”放进了同一个工作台。

这个版本先不做：

- GitHub OAuth / GitHub App 安装
- 多人协作
- 云端存储
- 权限与组织管理

因为对“自己用”的版本来说，先把工作流跑顺，比把平台做满更重要。

## 启动方式

在这个目录里直接运行：

```bash
node server.mjs
```

默认地址：

[http://127.0.0.1:3002](http://127.0.0.1:3002)

## 使用方式

### 1. Mock 模式

默认就是 `Mock`，不需要任何密钥。

适合：

- 先确认你喜不喜欢这个工作流
- 先练一遍故事板与插话逻辑
- 本地演示和产品思路验证

### 2. OpenAI-compatible 模式

右上角点“设置”，切到 `OpenAI-compatible`，填写：

- Base URL
- Model
- API Key

说明：

- `Base URL / Model` 会记在浏览器里
- `API Key` 默认只保留在当前页面内存，刷新后不会自动保存
- 这个版本通过本地 Node 服务转发请求，避免浏览器跨域问题

### 3. Codex Local 模式

右上角点“设置”，切到 `Codex Local`。

说明：

- 页面会调用本机已经安装并登录的 `codex` CLI
- 使用的是你这台机器当前 `Codex` 的登录态，不需要把 key 暴露给网页
- 可以选填 `Workspace Path`，填入后才让 Codex 在那个本地目录里读取代码上下文
- 这个版本默认以 `read-only` 方式调用 `codex exec`，先把“用 Codex 生成故事板和计划”跑通，不直接改代码
- 为了适合网页交互，Codex Local 默认使用低推理强度；需要深度接管时再单独提升执行方式

## 结构说明

- [server.mjs](/Users/lisa/Documents/自己的项目/team-workbench/server.mjs)：本地服务与 Mock / Live 编排
- [public/index.html](/Users/lisa/Documents/自己的项目/team-workbench/public/index.html)：页面骨架
- [public/styles.css](/Users/lisa/Documents/自己的项目/team-workbench/public/styles.css)：视觉样式
- [public/app.js](/Users/lisa/Documents/自己的项目/team-workbench/public/app.js)：前端状态、故事板渲染、导出与插话逻辑

## 下一步建议

如果你准备继续把它做成真正高频使用的工具，下一轮最值得加的是：

1. 真正的 repo 上下文接入
2. 交付物版本历史
3. 故事模板库
4. 真正的任务状态机
5. 文件上传与上下文解析
