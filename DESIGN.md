# DESIGN.md

## Direction Notes
- Rejected direction 1: `Editorial Control`
  - Vibe: 编辑部台账，信息密度高，材质感明显
  - Why not picked: 结构清楚，但视觉个性太强，不够“苹果式极简”
- Rejected direction 2: `Frosted Dashboard`
  - Vibe: 大量毛玻璃和悬浮层，未来感更强
  - Why not picked: 容易滑向常见玻璃态模板，不够克制
- Chosen direction: `Apple-Inspired Minimal`
  - Vibe: 系统级简洁、干净留白、柔和材质、安静而高级
  - Why it fits: 当前产品是长期使用的本地工作台，更需要低打扰和高可读性，而不是强风格表演

## 1. Project Context
- Product or campaign: `Team Workbench` 本地 AI 团队工作台
- Audience: 独立开发者、单人产品负责人、需要长期推进多个项目的人
- Core goal: 把“故事、团队、任务、交付物、状态”做成一个高级但低干扰的操作界面
- Required tone: 极简、冷静、可信、接近系统级产品体验

## 2. Visual Theme And Atmosphere
- Overall vibe: `Apple-Inspired Minimal`
- Emotional target: 像在使用一款成熟的原生桌面应用，而不是一个临时拼出来的网页工具
- Visual metaphors: 卡片层、柔和玻璃、系统工具栏、内容为主的操作面
- Density level: 中密度，强调留白和节奏，不追求堆满信息

## 3. Color Palette And Semantic Roles
- Primary: `#111111`
- Secondary: `#3D3D43`
- Tertiary: `#5D5D64`
- Accent: `#0071E3`
- Support accent: `#34C759`
- Background: `#F5F5F7`
- Surface: `rgba(255,255,255,0.94)`
- Surface solid: `#FFFFFF`
- Text primary: `#111111`
- Text secondary: `#3D3D43`
- Text tertiary: `#5D5D64`
- Border: `rgba(17,17,17,0.10)`
- Success / warning / error: `#34C759` / `#FF9F0A` / `#FF453A`
- Color rules: 大面积保持浅灰白，蓝色只用于主要动作和焦点，其他颜色只作为状态信号出现
- Contrast rules: 关键信息必须至少落在 `Primary / Secondary / Tertiary` 三层里，不允许标题、状态、摘要、说明都挤在同一层灰度
- Contrast rules: 标签、状态 pill、摘要框、运行信息和列表卡片必须比背景再深一档，不能只靠边框区分

## 4. Typography Rules
- Display font: 系统优先 `SF Pro Display` / `-apple-system`
- Body font: 系统优先 `SF Pro Text` / `-apple-system`
- Label font: 系统优先 `SF Mono` / `ui-monospace`
- Fallbacks: `BlinkMacSystemFont`, `Segoe UI`, `PingFang SC`, `Noto Sans SC`, sans-serif
- Weight strategy: 标题 600，正文 400/500，系统标签 500/600
- Type scale: 标题大但不过分，正文均匀，状态和说明更轻更小
- Letter spacing rules: 尽量自然，只给英文小标签极轻 tracking
- Line-height rules: 主界面 1.5-1.65，阅读器 1.7+

## 5. Layout Principles
- Grid logic: 左侧轻量导航，中间主工作区，右侧阅读器或状态栏
- Spacing scale: `8 / 12 / 16 / 20 / 24 / 32 / 40`
- Radius strategy: 外层面板 28px，卡片 22px，输入区和按钮 18px，胶囊 999px
- Section rhythm: 大区块清晰分隔，小组件尽量规整
- Content width rules: 全局最大宽度 `1800px`，阅读器宽而舒展
- Alignment tendencies: 左对齐，尽量不做装饰性居中

## 6. Component Stylings
- Buttons: 主按钮用纯净蓝色实体，次按钮为半透明白底，边框非常轻
- Inputs: 纯净白底、轻边框、聚焦时仅出现淡蓝色 halo
- Cards: 白色或半透明白色卡片，柔阴影，边框细，材质感轻
- Navigation: 参考系统工具栏和 segmented control，避免夸张高亮
- Tables / lists: 清晰但克制，但必须先保证文字和状态有足够对比，不允许因“极简”牺牲辨识度
- Modals / overlays: 深色透明遮罩 + 浅色磨砂弹层
- Empty states: 短句、低情绪、不插画

## 7. Motion And Interaction
- Motion style: 轻、短、平滑，像原生系统动画
- Entry transitions: `160-220ms`, `cubic-bezier(0.28, 0.11, 0.32, 1)`
- Hover / press behavior: 轻微抬升、阴影略变、背景略亮
- Scroll behavior: 每个内容区独立滚动，不做多余吸附
- Duration and easing rules: 所有动画都应低存在感

## 8. Depth, Imagery, And Texture
- Elevation model: 背景 0，面板 1，浮层 2，模态 3
- Shadow style: 柔和、短距离、多层浅阴影
- Background treatment: 浅灰白纯背景 + 极淡光晕，不再使用噪点或纸面纹理
- Illustration / photo direction: 默认无插图
- Texture / pattern usage: 禁止高频纹理和装饰性图案

## 9. Responsive Behavior
- Breakpoints: `1440`, `1180`, `900`, `640`
- Mobile priorities: 优先保留导航、运行状态、交付物阅读和故事切换
- Touch target rules: 所有主要操作 `42px+`
- Collapse / stack behavior: 三栏变双栏，再变单栏；总览与团队页保持大卡片可读性

## 10. Do And Don'ts
- Do: 保持像高级原生工具，而不是普通网页后台
- Do: 用留白、对齐和材质感解决高级感
- Do: 让阅读体验始终优先
- Do: 让状态反馈清楚，但不要大声
- Don't: 用过重的深色块、强纹理、厚重拟物或夸张渐变
- Don't: 把每个区域都做成不同风格
- Don't: 用太多装饰性的颜色和视觉噪音

## 11. Reusable Prompt Guide
- When creating new screens: 优先判断它是“工具页面”还是“阅读页面”，都要保持系统级克制
- When making a presentation: 以浅底、黑字、蓝色点缀为主，强调层级和留白
- When making a poster or hero image: 只借鉴苹果式秩序感，不要直接复刻官网视觉
- When exploring variants: 可以变化亮度和材质，但不要脱离 `Apple-Inspired Minimal`
