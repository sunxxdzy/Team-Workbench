const STORIES_KEY = "team-workbench-stories-v1";
const UI_KEY = "team-workbench-ui-v1";

const elements = {
  serverPill: document.querySelector("#server-pill"),
  providerPill: document.querySelector("#provider-pill"),
  activityPill: document.querySelector("#activity-pill"),
  storyList: document.querySelector("#story-list"),
  clearStories: document.querySelector("#clear-stories"),
  modeRun: document.querySelector("#mode-run"),
  modeTakeover: document.querySelector("#mode-takeover"),
  runForm: document.querySelector("#run-form"),
  runButton: document.querySelector("#run-button"),
  seedRun: document.querySelector("#seed-run"),
  goalInput: document.querySelector("#goal-input"),
  takeoverFields: document.querySelector("#takeover-fields"),
  takeoverRepo: document.querySelector("#takeover-repo"),
  takeoverBranch: document.querySelector("#takeover-branch"),
  takeoverContext: document.querySelector("#takeover-context"),
  takeoverConstraints: document.querySelector("#takeover-constraints"),
  runHint: document.querySelector("#run-hint"),
  runProgress: document.querySelector("#run-progress"),
  progressTitle: document.querySelector("#progress-title"),
  progressCopy: document.querySelector("#progress-copy"),
  boardTitle: document.querySelector("#board-title"),
  boardSummary: document.querySelector("#board-summary"),
  storyRuntime: document.querySelector("#story-runtime"),
  storyRuntimeStatus: document.querySelector("#story-runtime-status"),
  storyRuntimeMeta: document.querySelector("#story-runtime-meta"),
  storyRuntimeTitle: document.querySelector("#story-runtime-title"),
  storyRuntimeCopy: document.querySelector("#story-runtime-copy"),
  continueStory: document.querySelector("#continue-story"),
  teamWorkspace: document.querySelector("#team-workspace"),
  teamDrawer: document.querySelector("#team-drawer"),
  teamDrawerToggle: document.querySelector("#team-drawer-toggle"),
  teamThreadList: document.querySelector("#team-thread-list"),
  teamThreadTitle: document.querySelector("#team-thread-title"),
  teamThreadMeta: document.querySelector("#team-thread-meta"),
  teamThreadFeed: document.querySelector("#team-thread-feed"),
  overviewStats: document.querySelector("#overview-stats"),
  overviewCopy: document.querySelector("#overview-copy"),
  overviewGrid: document.querySelector("#overview-grid"),
  coreLane: document.querySelector("#core-lane"),
  chatLane: document.querySelector("#chat-lane"),
  activeLane: document.querySelector("#active-lane"),
  doneLane: document.querySelector("#done-lane"),
  deliverableLane: document.querySelector("#deliverable-lane"),
  coreCount: document.querySelector("#core-count"),
  chatCount: document.querySelector("#chat-count"),
  activeCount: document.querySelector("#active-count"),
  doneCount: document.querySelector("#done-count"),
  deliverableCount: document.querySelector("#deliverable-count"),
  exportJson: document.querySelector("#export-json"),
  exportMarkdown: document.querySelector("#export-markdown"),
  interruptForm: document.querySelector("#interrupt-form"),
  interruptInput: document.querySelector("#interrupt-input"),
  interruptButton: document.querySelector("#interrupt-button"),
  agentList: document.querySelector("#agent-list"),
  detailTitle: document.querySelector("#detail-title"),
  detailMeta: document.querySelector("#detail-meta"),
  detailContent: document.querySelector("#detail-content"),
  openSettings: document.querySelector("#open-settings"),
  closeSettings: document.querySelector("#close-settings"),
  settingsModal: document.querySelector("#settings-modal"),
  settingsForm: document.querySelector("#settings-form"),
  providerKind: document.querySelector("#provider-kind"),
  providerBaseUrlField: document.querySelector("#provider-base-url-field"),
  providerBaseUrl: document.querySelector("#provider-base-url"),
  providerModel: document.querySelector("#provider-model"),
  providerApiKeyField: document.querySelector("#provider-api-key-field"),
  providerApiKey: document.querySelector("#provider-api-key"),
  providerWorkspacePathField: document.querySelector("#provider-workspace-path-field"),
  providerWorkspacePath: document.querySelector("#provider-workspace-path"),
  providerHelp: document.querySelector("#provider-help"),
  pageTabs: Array.from(document.querySelectorAll("[data-view-tab]")),
  toast: document.querySelector("#toast"),
};

const views = new Set(["launch", "story", "tasks", "deliverables", "team", "history"]);

const defaultUi = {
  mode: "run",
  view: "launch",
  teamDrawerCollapsed: false,
  provider: {
    kind: "codex-local",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-5.4",
    workspacePath: "",
  },
};

const state = {
  stories: loadStories(),
  selectedStoryId: null,
  running: false,
  storyRequests: {},
  jobPollers: {},
  jobClockTimer: null,
  toastTimer: null,
  serverReady: false,
  codexStatus: null,
  ui: loadUi(),
  sessionProvider: {
    apiKey: "",
  },
};

const ROLE_VISUALS = [
  {
    key: "coord",
    matcher: /(项目统筹|chief executive|ceo|统筹|负责人|管理|协调|战略|lead)/i,
    avatar: "统",
    variant: "orbit",
    accent: "#2f7b72",
    soft: "#e8f3f1",
    ink: "#1f6159",
    glow: "rgba(47, 123, 114, 0.24)",
  },
  {
    key: "tech",
    matcher: /(技术|cto|工程|开发|builder|architect|程序|前端|后端)/i,
    avatar: "技",
    variant: "hex",
    accent: "#3a6fd8",
    soft: "#ecf1ff",
    ink: "#234a95",
    glow: "rgba(58, 111, 216, 0.22)",
  },
  {
    key: "design",
    matcher: /(设计|视觉|ui|ux|品牌)/i,
    avatar: "设",
    variant: "diamond",
    accent: "#d16a4d",
    soft: "#fff0ea",
    ink: "#9a3c25",
    glow: "rgba(209, 106, 77, 0.22)",
  },
  {
    key: "market",
    matcher: /(市场|增长|营销|传播|sales)/i,
    avatar: "市",
    variant: "slash",
    accent: "#c58b2c",
    soft: "#fff7e6",
    ink: "#8b6218",
    glow: "rgba(197, 139, 44, 0.22)",
  },
  {
    key: "feedback",
    matcher: /(用户反馈|客服|支持|community|用户研究|用户成功)/i,
    avatar: "用",
    variant: "bubble",
    accent: "#429f73",
    soft: "#ebf7f1",
    ink: "#216448",
    glow: "rgba(66, 159, 115, 0.22)",
  },
  {
    key: "finance",
    matcher: /(财务|预算|finance|商业化|定价)/i,
    avatar: "财",
    variant: "coin",
    accent: "#5a6472",
    soft: "#f2f4f7",
    ink: "#36404a",
    glow: "rgba(90, 100, 114, 0.2)",
  },
  {
    key: "content",
    matcher: /(内容|编辑|文案|课程|story|绘本)/i,
    avatar: "内",
    variant: "bookmark",
    accent: "#b4683d",
    soft: "#fdf1e8",
    ink: "#7b4526",
    glow: "rgba(180, 104, 61, 0.22)",
  },
  {
    key: "research",
    matcher: /(研究|调研|分析|research|data)/i,
    avatar: "研",
    variant: "scope",
    accent: "#4f76a3",
    soft: "#eef4fb",
    ink: "#315276",
    glow: "rgba(79, 118, 163, 0.22)",
  },
  {
    key: "ops",
    matcher: /(运营|实施|交付|ops|执行)/i,
    avatar: "运",
    variant: "ribbon",
    accent: "#6d8b3d",
    soft: "#f2f7ea",
    ink: "#496127",
    glow: "rgba(109, 139, 61, 0.22)",
  },
  {
    key: "qa",
    matcher: /(质控|审核|review|reviewer|测试|qa|风控)/i,
    avatar: "审",
    variant: "shield",
    accent: "#a85454",
    soft: "#faeeee",
    ink: "#763434",
    glow: "rgba(168, 84, 84, 0.22)",
  },
  {
    key: "product",
    matcher: /(产品|product|pm)/i,
    avatar: "产",
    variant: "tile",
    accent: "#397f93",
    soft: "#e8f4f7",
    ink: "#25515f",
    glow: "rgba(57, 127, 147, 0.22)",
  },
];

init();

function init() {
  state.selectedStoryId = state.stories[0]?.id || null;

  bindEvents();
  syncSettingsForm();
  syncModeButtons();
  syncView();
  renderAll();
  pingHealth();
  resumePendingJobs();
}

function bindEvents() {
  elements.modeRun.addEventListener("click", () => setMode("run"));
  elements.modeTakeover.addEventListener("click", () => setMode("takeover"));
  elements.seedRun.addEventListener("click", fillExamplePrompt);
  elements.runForm.addEventListener("submit", handleRunSubmit);
  elements.storyList.addEventListener("click", handleStoryListClick);
  elements.deliverableLane.addEventListener("click", handleDeliverableClick);
  elements.exportJson.addEventListener("click", exportSelectedStoryJson);
  elements.exportMarkdown.addEventListener("click", exportSelectedStoryMarkdown);
  elements.clearStories.addEventListener("click", clearStories);
  elements.openSettings.addEventListener("click", () => toggleSettings(true));
  elements.closeSettings.addEventListener("click", () => toggleSettings(false));
  elements.pageTabs.forEach((button) => {
    button.addEventListener("click", () => {
      setView(button.dataset.viewTab);
    });
  });
  elements.providerKind.addEventListener("change", syncProviderFields);
  elements.settingsModal.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.closeModal === "true") {
      toggleSettings(false);
    }
  });
  elements.settingsForm.addEventListener("submit", handleSettingsSubmit);
  elements.interruptForm.addEventListener("submit", handleInterruptSubmit);
  elements.continueStory.addEventListener("click", handleContinueStory);
  elements.teamDrawerToggle.addEventListener("click", toggleTeamDrawer);
  elements.teamThreadList.addEventListener("click", handleTeamThreadClick);
  elements.overviewGrid.addEventListener("click", handleOverviewClick);
}

function setMode(mode) {
  state.ui.mode = mode === "takeover" ? "takeover" : "run";
  saveUi();
  syncModeButtons();
  renderComposerHint();
}

function setView(view) {
  const nextView = views.has(view) ? view : "launch";
  state.ui.view = nextView;
  saveUi();
  syncView();
}

function toggleTeamDrawer() {
  state.ui.teamDrawerCollapsed = !state.ui.teamDrawerCollapsed;
  saveUi();
  renderTeamWorkspace();
}

function handleTeamThreadClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const button = target.closest("[data-team-thread]");
  if (!(button instanceof HTMLElement)) {
    return;
  }

  const threadId = button.dataset.teamThread;
  if (!threadId) {
    return;
  }

  const story = getSelectedStory();
  if (!story) {
    return;
  }

  story.selectedTeamThreadId = threadId;
  persistStories();
  renderTeamWorkspace();
}

function handleOverviewClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const continueButton = target.closest("[data-overview-continue]");
  if (continueButton instanceof HTMLElement) {
    const storyId = continueButton.dataset.overviewContinue;
    if (!storyId) {
      return;
    }

    void handleContinueStory(storyId);
    return;
  }

  const button = target.closest("[data-overview-story]");
  if (!(button instanceof HTMLElement)) {
    return;
  }

  const storyId = button.dataset.overviewStory;
  if (!storyId) {
    return;
  }

  state.selectedStoryId = storyId;
  setView("story");
  renderAll();
}

function syncView() {
  const view = views.has(state.ui.view) ? state.ui.view : "launch";
  state.ui.view = view;
  document.body.dataset.view = view;

  elements.pageTabs.forEach((button) => {
    const active = button.dataset.viewTab === view;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
}

function syncModeButtons() {
  const isTakeover = state.ui.mode === "takeover";
  elements.modeRun.classList.toggle("is-active", !isTakeover);
  elements.modeTakeover.classList.toggle("is-active", isTakeover);
  elements.takeoverFields.classList.toggle("is-hidden", !isTakeover);
}

function fillExamplePrompt() {
  if (state.ui.mode === "takeover") {
    elements.goalInput.value = "接管一个已有的官网项目，把首页改成更像 AI 团队工作台的表达方式。";
    elements.takeoverRepo.value = "marketing-site";
    elements.takeoverBranch.value = "main";
    elements.takeoverContext.value =
      "当前是普通 SaaS 官网，卖点很多但层次不清。希望先重做首页信息架构和首屏叙事。";
    elements.takeoverConstraints.value =
      "不要换技术栈；第一轮只动首页；优先保证信息清晰和转化路径。";
  } else {
    elements.goalInput.value =
      "帮我做一个我自己长期能用的本地 AI 团队工作台，可以拆需求、推进任务、沉淀交付物，还能随时插话调整方向。";
  }
}

async function handleRunSubmit(event) {
  event.preventDefault();

  if (state.running) {
    return;
  }

  const goal = elements.goalInput.value.trim();
  if (!goal) {
    showToast("先写清楚你的目标。");
    elements.goalInput.focus();
    return;
  }

  const payload = {
    mode: state.ui.mode,
    goal,
    repo: elements.takeoverRepo.value.trim(),
    branch: elements.takeoverBranch.value.trim(),
    context: elements.takeoverContext.value.trim(),
    constraints: elements.takeoverConstraints.value.trim(),
    provider: getProviderPayload(),
  };

  const story = createPendingStory(payload);
  state.stories.unshift(story);
  state.selectedStoryId = story.id;
  persistStories();
  setView("story");
  renderAll();
  ensureStoryClock();
  setRunState(true);
  setStoryRequestState(story.id, "run");

  try {
    const job = await requestJob("/api/run", payload);
    attachJobToStory(story.id, job);
    persistStories();
    renderAll();
    setStoryRequestState(story.id, "");
    setRunState(false);
    showToast(`团队已开始运行：${story.title}`);
    trackJob(story.id, job, "run");
  } catch (error) {
    markStoryPaused(
      story.id,
      error instanceof Error ? error.message : "启动失败。",
      "启动失败，等待你继续推进。",
    );
    setStoryRequestState(story.id, "");
    setRunState(false);
    showToast(error instanceof Error ? error.message : "启动失败。");
  }
}

async function handleInterruptSubmit(event) {
  event.preventDefault();

  const story = getSelectedStory();
  const message = elements.interruptInput.value.trim();

  if (!story) {
    showToast("先启动一个故事，再给团队插话。");
    return;
  }

  if (story.pendingJobId) {
    showToast("这个故事当前已经有任务在进行中。");
    return;
  }

  if (!message) {
    showToast("插话内容不能为空。");
    elements.interruptInput.focus();
    return;
  }

  if (getStoryRequestKind(story.id)) {
    showToast("这个故事正在提交新的动作，请稍等片刻。");
    return;
  }

  const humanEntry = {
    id: `human-${Date.now()}`,
    agentId: "human",
    speaker: "你",
    role: "人工插话",
    kind: "interrupt",
    text: message,
    isHuman: true,
    createdAt: new Date().toISOString(),
  };

  story.chat.push(humanEntry);
  story.status = "running";
  story.updatedAt = new Date().toISOString();
  story.lastError = "";
  story.runtimeSummary = "正在根据你的插话继续推进。";
  persistStories();
  renderAll();
  ensureStoryClock();
  setStoryRequestState(story.id, "interrupt");

  try {
    const job = await requestJob("/api/interrupt", {
      message,
      story: summarizeStory(story),
      provider: getProviderPayload(),
    });

    attachJobToStory(story.id, job);
    elements.interruptInput.value = "";
    persistStories();
    renderAll();
    setStoryRequestState(story.id, "");
    showToast("团队已经吸收你的插话。");
    trackJob(story.id, job, "interrupt");
  } catch (error) {
    markStoryPaused(
      story.id,
      error instanceof Error ? error.message : "插话处理失败。",
      "插话任务已中断，可点击继续推进。",
    );
    setStoryRequestState(story.id, "");
    showToast(error instanceof Error ? error.message : "插话处理失败。");
  }
}

function handleStoryListClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const deleteButton = target.closest("[data-delete-story]");
  if (deleteButton instanceof HTMLElement) {
    const storyId = deleteButton.dataset.deleteStory;
    deleteStory(storyId);
    return;
  }

  const storyButton = target.closest("[data-story-id]");
  if (!(storyButton instanceof HTMLElement)) {
    return;
  }

  const storyId = storyButton.dataset.storyId;
  if (!storyId) {
    return;
  }

  state.selectedStoryId = storyId;
  setView("story");
  renderAll();
}

function handleDeliverableClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const card = target.closest("[data-deliverable-id]");
  if (!(card instanceof HTMLElement)) {
    return;
  }

  const deliverableId = card.dataset.deliverableId;
  if (!deliverableId) {
    return;
  }

  const story = getSelectedStory();
  if (!story) {
    return;
  }

  story.selectedDeliverableId = deliverableId;
  persistStories();
  if (state.ui.view === "story") {
    setView("deliverables");
  }
  renderInspector();
  renderDeliverables();
}

function deleteStory(storyId) {
  if (!storyId) {
    return;
  }

  const story = getStoryById(storyId);
  if (!story) {
    return;
  }

  const confirmed = window.confirm(`删除故事「${story.title}」？`);
  if (!confirmed) {
    return;
  }

  stopStoryPolling(storyId);

  state.stories = state.stories.filter((item) => item.id !== storyId);
  if (state.selectedStoryId === storyId) {
    state.selectedStoryId = state.stories[0]?.id || null;
  }
  ensureStoryClock();
  persistStories();
  renderAll();
}

function clearStories() {
  if (!state.stories.length) {
    return;
  }

  const confirmed = window.confirm("清空所有故事？这个操作不可撤销。");
  if (!confirmed) {
    return;
  }

  stopAllStoryPolling();

  state.stories = [];
  state.selectedStoryId = null;
  ensureStoryClock();
  persistStories();
  renderAll();
}

function handleSettingsSubmit(event) {
  event.preventDefault();

  const providerKind = normalizeProviderKind(elements.providerKind.value);
  const providerModel = normalizeProviderModel(providerKind, elements.providerModel.value);

  state.ui.provider.kind = providerKind;
  state.ui.provider.baseUrl = elements.providerBaseUrl.value.trim() || defaultUi.provider.baseUrl;
  state.ui.provider.model = providerModel;
  state.ui.provider.workspacePath = elements.providerWorkspacePath.value.trim();
  state.sessionProvider.apiKey = elements.providerApiKey.value.trim();

  saveUi();
  renderTopbar();
  renderComposerHint();
  syncProviderFields();
  toggleSettings(false);

  showToast(
    state.ui.provider.kind === "mock"
      ? "已切换到 Mock 模式。"
      : state.ui.provider.kind === "codex-local"
        ? "已保存 Codex Local 设置。后续会调用本机已登录的 Codex CLI。"
        : "已保存 OpenAI-compatible 设置。API key 只保留在当前页面内存。",
  );
}

function toggleSettings(open) {
  elements.settingsModal.classList.toggle("is-hidden", !open);
  elements.settingsModal.setAttribute("aria-hidden", String(!open));

  if (open) {
    syncSettingsForm();
  }
}

function syncSettingsForm() {
  elements.providerKind.value = state.ui.provider.kind;
  elements.providerBaseUrl.value = state.ui.provider.baseUrl;
  elements.providerModel.value = normalizeProviderModel(
    state.ui.provider.kind,
    state.ui.provider.model,
  );
  elements.providerApiKey.value = state.sessionProvider.apiKey;
  elements.providerWorkspacePath.value = state.ui.provider.workspacePath || "";
  syncProviderFields();
}

function getProviderPayload() {
  return {
    kind: state.ui.provider.kind,
    baseUrl: state.ui.provider.baseUrl,
    model: state.ui.provider.model,
    apiKey: state.sessionProvider.apiKey,
    workspacePath: state.ui.provider.workspacePath,
  };
}

function createPendingStory(payload, existingStoryId = "") {
  const now = new Date().toISOString();
  return normalizeStory({
    id: existingStoryId || createId("story"),
    title: inferStoryTitle(payload.goal, payload.mode),
    summary: "任务已创建，等待团队返回第一轮判断与交付物。",
    goal: payload.goal,
    mode: payload.mode,
    repo: payload.repo,
    branch: payload.branch,
    context: payload.context,
    constraints: payload.constraints,
    providerLabel: getProviderPillText(payload.provider),
    providerMode: payload.provider?.kind || "mock",
    status: "running",
    createdAt: existingStoryId ? getStoryById(existingStoryId)?.createdAt || now : now,
    updatedAt: now,
    agents: [],
    core: [],
    chat: [],
    active: [],
    done: [],
    deliverables: [],
    pendingJobId: "",
    pendingJobKind: "run",
    runtimePhase: "任务已创建，等待执行",
    runtimeSummary: "请求已经发到本地服务。执行过程中会持续显示运行状态和最后心跳。",
    runtimeStartedAt: now,
    runtimeHeartbeatAt: now,
    lastError: "",
    selectedDeliverableId: "",
    selectedTeamThreadId: "all",
  });
}

function normalizeStory(rawStory) {
  const story = rawStory || {};
  const staleRunning = story.status === "running" && !story.pendingJobId;

  return {
    id: story.id || createId("story"),
    title: story.title || "未命名故事",
    summary: story.summary || "",
    goal: story.goal || "",
    mode: story.mode === "takeover" ? "takeover" : "run",
    repo: story.repo || "",
    branch: story.branch || "",
    context: story.context || "",
    constraints: story.constraints || "",
    providerLabel: story.providerLabel || "Mock",
    providerMode: story.providerMode || "mock",
    status: staleRunning ? "paused" : story.status === "paused" ? "paused" : story.status === "running" ? "running" : "ready",
    createdAt: story.createdAt || new Date().toISOString(),
    updatedAt: story.updatedAt || new Date().toISOString(),
    agents: Array.isArray(story.agents)
      ? story.agents.map((agent) => ({
          ...agent,
          lastNote: agent.lastNote || "",
        }))
      : [],
    core: Array.isArray(story.core) ? story.core : [],
    chat: Array.isArray(story.chat) ? story.chat : [],
    active: Array.isArray(story.active) ? story.active : [],
    done: Array.isArray(story.done) ? story.done : [],
    deliverables: Array.isArray(story.deliverables) ? story.deliverables : [],
    pendingJobId: story.pendingJobId || "",
    pendingJobKind: story.pendingJobKind || "",
    runtimePhase:
      story.runtimePhase ||
      (staleRunning ? "未检测到正在运行的任务" : story.status === "ready" ? "当前已就绪" : ""),
    runtimeSummary:
      story.runtimeSummary ||
      (staleRunning ? "页面刷新或服务重启后未找到原任务，可点击继续推进。" : ""),
    runtimeStartedAt: story.runtimeStartedAt || "",
    runtimeHeartbeatAt: story.runtimeHeartbeatAt || "",
    lastError: story.lastError || "",
    selectedDeliverableId: story.selectedDeliverableId || "",
    selectedTeamThreadId: story.selectedTeamThreadId || "all",
  };
}

function hydrateStoryWithRunResult(story, result) {
  story.title = result.title;
  story.summary = result.summary;
  story.providerLabel = result.meta?.providerLabel || story.providerLabel;
  story.providerMode = result.meta?.providerMode || story.providerMode;
  story.agents = (result.agents || []).map((agent) => ({
    ...agent,
    status: "queued",
    lastNote: "",
  }));
  story.core = result.core ? [result.core] : [];
  story.chat = [];
  story.active = [];
  story.done = [];
  story.deliverables = [];
  story.lastError = "";
}

async function requestJob(endpoint, payload) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok || !data.ok || !data.job) {
    throw new Error(data.error || "任务启动失败。");
  }

  return data.job;
}

function attachJobToStory(storyId, job) {
  const story = getStoryById(storyId);
  if (!story || !job) {
    return;
  }

  story.pendingJobId = job.id;
  story.pendingJobKind = job.kind || story.pendingJobKind || "run";
  story.providerLabel = job.providerLabel || story.providerLabel;
  story.status = "running";
  story.runtimePhase = job.phase || "任务进行中";
  story.runtimeSummary =
    job.kind === "run"
      ? "首轮任务正在执行，完成后会自动把结果推进到故事板。"
      : "插话任务正在执行，完成后会自动把增量结果推进到故事板。";
  story.runtimeStartedAt = job.startedAt || job.createdAt || new Date().toISOString();
  story.runtimeHeartbeatAt = job.heartbeatAt || job.updatedAt || job.createdAt || new Date().toISOString();
  story.updatedAt = new Date().toISOString();
  story.lastError = "";
  ensureStoryClock();
}

function syncJobToStory(storyId, job) {
  const story = getStoryById(storyId);
  if (!story || !job) {
    return;
  }

  story.pendingJobId = job.id || story.pendingJobId;
  story.pendingJobKind = job.kind || story.pendingJobKind;
  story.providerLabel = job.providerLabel || story.providerLabel;
  story.status = job.status === "failed" ? "paused" : "running";
  story.runtimePhase = job.phase || story.runtimePhase;
  story.runtimeStartedAt = job.startedAt || job.createdAt || story.runtimeStartedAt;
  story.runtimeHeartbeatAt = job.heartbeatAt || job.updatedAt || story.runtimeHeartbeatAt;
  story.updatedAt = new Date().toISOString();
  ensureStoryClock();
}

function getStoryRequestKind(storyId) {
  return storyId ? state.storyRequests[storyId] || "" : "";
}

function setStoryRequestState(storyId, kind) {
  if (!storyId) {
    return;
  }

  if (kind) {
    state.storyRequests[storyId] = kind;
  } else {
    delete state.storyRequests[storyId];
  }

  ensureStoryClock();
  renderTopbar();

  if (state.ui.view === "history") {
    renderOverview();
  }

  if (storyId === state.selectedStoryId) {
    renderBoard();
    renderRuntimePanel();
  }
}

function isStoryBusy(story) {
  return Boolean(
    story && (story.status === "running" || story.pendingJobId || getStoryRequestKind(story.id)),
  );
}

function getRunningStories() {
  return state.stories.filter((story) => isStoryBusy(story));
}

function getPausedStories() {
  return state.stories.filter((story) => story.status === "paused");
}

function ensureStoryClock() {
  const hasPendingStories = getRunningStories().length > 0;

  if (hasPendingStories && !state.jobClockTimer) {
    state.jobClockTimer = window.setInterval(() => {
      renderTopbar();

      if (state.ui.view === "history") {
        renderOverview();
      }

      const selectedStory = getSelectedStory();
      if (selectedStory && isStoryBusy(selectedStory)) {
        renderRuntimePanel();
      }
    }, 1000);
  }

  if (!hasPendingStories && state.jobClockTimer) {
    window.clearInterval(state.jobClockTimer);
    state.jobClockTimer = null;
  }
}

function stopStoryPolling(storyId) {
  if (!storyId) {
    return;
  }

  if (state.jobPollers[storyId]) {
    window.clearTimeout(state.jobPollers[storyId]);
    delete state.jobPollers[storyId];
  }

  ensureStoryClock();
}

function stopAllStoryPolling() {
  Object.keys(state.jobPollers).forEach((storyId) => {
    window.clearTimeout(state.jobPollers[storyId]);
    delete state.jobPollers[storyId];
  });

  ensureStoryClock();
}

function trackJob(storyId, job, sourceKind) {
  stopStoryPolling(storyId);
  ensureStoryClock();
  void pollJob(storyId, job.id, sourceKind || job.kind || "run");
}

async function pollJob(storyId, jobId, sourceKind) {
  const story = getStoryById(storyId);
  if (!story || story.pendingJobId !== jobId) {
    return;
  }

  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
    let data = {};

    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok || !data.ok || !data.job) {
      throw new Error(data.error || "无法获取任务状态。");
    }

    const job = data.job;
    syncJobToStory(storyId, job);
    persistStories();
    renderStoryHeartbeat(storyId);

    if (job.status === "completed") {
      await applyCompletedJob(storyId, job, sourceKind);
      return;
    }

    if (job.status === "failed") {
      handleTrackedJobFailure(
        storyId,
        job.error || "任务已中断。",
        "任务已中断，可点击继续推进。",
        jobId,
      );
      return;
    }

    state.jobPollers[storyId] = window.setTimeout(() => {
      void pollJob(storyId, jobId, sourceKind);
    }, 1500);
  } catch (error) {
    handleTrackedJobFailure(
      storyId,
      error instanceof Error ? error.message : "任务状态查询失败。",
      "服务没有保留这次任务记录，可点击继续推进。",
      jobId,
    );
  }
}

async function applyCompletedJob(storyId, job, sourceKind) {
  const story = getStoryById(storyId);
  if (!story) {
    stopStoryPolling(storyId);
    return;
  }

  stopStoryPolling(storyId);
  story.runtimePhase = "模型已返回，正在写入故事板";
  story.runtimeSummary = "结果已经返回，正在按时间线把内容推进到故事板。";
  story.runtimeHeartbeatAt = new Date().toISOString();
  persistStories();
  renderStoryHeartbeat(storyId);

  if (sourceKind === "run" && job.result) {
    hydrateStoryWithRunResult(story, job.result);
    persistStories();
    renderStoryContent(storyId);
  }

  await playTimeline(story.id, job.result?.timeline || []);

  const current = getStoryById(storyId);
  if (current) {
    current.status = "ready";
    current.pendingJobId = "";
    current.pendingJobKind = "";
    current.runtimePhase = "当前已就绪";
    current.runtimeSummary = "上轮任务已完成。你可以继续插话，或点击“继续推进”让团队往下做。";
    current.runtimeHeartbeatAt = new Date().toISOString();
    current.updatedAt = new Date().toISOString();
    current.lastError = "";
    current.agents = current.agents.map((agent) => ({
      ...agent,
      status: agent.status === "working" ? "ready" : agent.status,
    }));
    persistStories();
    renderStoryContent(storyId);
  }

  ensureStoryClock();
}

function handleTrackedJobFailure(storyId, errorMessage, summary, jobId = "") {
  stopStoryPolling(storyId);
  setStoryRequestState(storyId, "");
  markStoryPaused(storyId, errorMessage, summary);
  const story = getStoryById(storyId);
  if (story && jobId && story.pendingJobId === jobId) {
    story.pendingJobId = "";
  }
  ensureStoryClock();
  showToast(errorMessage);
}

function markStoryPaused(storyId, errorMessage, summary) {
  const story = getStoryById(storyId);
  if (!story) {
    return;
  }

  story.status = "paused";
  story.pendingJobId = "";
  story.pendingJobKind = "";
  story.runtimePhase = "任务已中断";
  story.runtimeSummary = summary || "任务已中断，可点击继续推进。";
  story.runtimeHeartbeatAt = new Date().toISOString();
  story.updatedAt = new Date().toISOString();
  story.lastError = errorMessage || "";
  ensureStoryClock();
  persistStories();
  renderStoryContent(storyId);
}

function storyHasProgress(story) {
  return Boolean(
    story?.core?.length ||
      story?.chat?.length ||
      story?.active?.length ||
      story?.done?.length ||
      story?.deliverables?.length,
  );
}

function inferStoryTitle(goal, mode) {
  const cleanGoal = String(goal || "").trim();
  const lead = cleanGoal.length > 28 ? `${cleanGoal.slice(0, 28)}…` : cleanGoal || "未命名故事";
  return mode === "takeover" ? `接管执行 · ${lead}` : `团队运行 · ${lead}`;
}

function resumePendingJobs() {
  state.stories
    .filter((story) => story.pendingJobId)
    .forEach((story) => {
      trackJob(
        story.id,
        {
          id: story.pendingJobId,
          kind: story.pendingJobKind || "interrupt",
          status: "running",
          phase: story.runtimePhase || "正在恢复任务状态",
          providerLabel: story.providerLabel || "",
          targetTitle: story.title,
          startedAt: story.runtimeStartedAt || story.updatedAt,
          heartbeatAt: story.runtimeHeartbeatAt || story.updatedAt,
        },
        story.pendingJobKind || "interrupt",
      );
    });
}

async function handleContinueStory(storyId = "") {
  const resolvedStoryId = typeof storyId === "string" ? storyId : "";
  const story = resolvedStoryId ? getStoryById(resolvedStoryId) : getSelectedStory();
  if (!story || getStoryRequestKind(story.id)) {
    return;
  }

  if (story.pendingJobId) {
    trackJob(
      story.id,
      {
        id: story.pendingJobId,
        kind: story.pendingJobKind || "interrupt",
        status: "running",
        phase: story.runtimePhase || "正在重新连接任务状态",
        providerLabel: story.providerLabel || "",
        targetTitle: story.title,
        startedAt: story.runtimeStartedAt || story.updatedAt,
        heartbeatAt: story.runtimeHeartbeatAt || story.updatedAt,
      },
      story.pendingJobKind || "interrupt",
    );
    showToast("已重新连接到当前任务。");
    return;
  }

  if (!storyHasProgress(story)) {
    const payload = {
      mode: story.mode,
      goal: story.goal,
      repo: story.repo,
      branch: story.branch,
      context: story.context,
      constraints: story.constraints,
      provider: getProviderPayload(),
    };

    const pendingStory = createPendingStory(payload, story.id);
    Object.assign(story, pendingStory);
    persistStories();
    renderAll();
    ensureStoryClock();
    setStoryRequestState(story.id, "run");

    try {
      const job = await requestJob("/api/run", payload);
      attachJobToStory(story.id, job);
      persistStories();
      renderAll();
      setStoryRequestState(story.id, "");
      showToast("已重新启动这个故事。");
      trackJob(story.id, job, "run");
    } catch (error) {
      markStoryPaused(
        story.id,
        error instanceof Error ? error.message : "续跑失败。",
        "重新启动失败，可稍后再试。",
      );
      setStoryRequestState(story.id, "");
      showToast(error instanceof Error ? error.message : "续跑失败。");
    }
    return;
  }

  const resumeMessage = "继续按当前计划推进，优先完成未完成任务，并补齐关键交付物。";
  story.chat.push({
    id: `resume-${Date.now()}`,
    agentId: "human",
    speaker: "你",
    role: "人工续跑",
    kind: "interrupt",
    text: resumeMessage,
    isHuman: true,
    createdAt: new Date().toISOString(),
  });
  story.status = "running";
  story.lastError = "";
  story.runtimeSummary = "正在根据当前故事继续推进。";
  persistStories();
  renderAll();
  ensureStoryClock();
  setStoryRequestState(story.id, "interrupt");

  try {
    const job = await requestJob("/api/interrupt", {
      message: resumeMessage,
      story: summarizeStory(story),
      provider: getProviderPayload(),
    });
    attachJobToStory(story.id, job);
    persistStories();
    renderAll();
    setStoryRequestState(story.id, "");
    showToast("团队已继续推进当前故事。");
    trackJob(story.id, job, "interrupt");
  } catch (error) {
    markStoryPaused(
      story.id,
      error instanceof Error ? error.message : "续跑失败。",
      "继续推进失败，可再次重试。",
    );
    setStoryRequestState(story.id, "");
    showToast(error instanceof Error ? error.message : "续跑失败。");
  }
}

async function playTimeline(storyId, timeline) {
  for (const event of timeline) {
    const story = getStoryById(storyId);
    if (!story) {
      return;
    }

    applyEvent(story, event);
    story.updatedAt = new Date().toISOString();
    persistStories();
    renderStoryContent(storyId);

    const delay = event.type === "deliverable" ? 340 : event.type === "chat" ? 560 : 280;
    await sleep(delay);
  }
}

function applyEvent(story, event) {
  if (!event || typeof event !== "object") {
    return;
  }

  if (event.type === "agent") {
    const agent = story.agents.find((item) => item.id === event.agentId);
    if (agent) {
      agent.status = event.status || agent.status;
      agent.lastNote = event.note || agent.lastNote;
    }
    return;
  }

  if (event.type === "chat" && event.entry) {
    story.chat.push({
      ...event.entry,
      createdAt: new Date().toISOString(),
    });
    const agent = story.agents.find((item) => item.id === event.entry.agentId);
    if (agent) {
      agent.status = "working";
      agent.lastNote = event.entry.kind || "";
    }
    return;
  }

  if (event.type === "active" && event.card) {
    story.active.unshift(event.card);
    return;
  }

  if (event.type === "done" && event.card) {
    story.done.unshift(event.card);
    story.active = story.active.filter((item) => item.id !== event.card.id);
    const agent = story.agents.find((item) => item.id === event.card.owner);
    if (agent) {
      agent.status = "ready";
    }
    return;
  }

  if (event.type === "deliverable" && event.item) {
    story.deliverables.unshift(event.item);
    story.selectedDeliverableId = event.item.id;
  }
}

function summarizeStory(story) {
  return {
    title: story.title,
    goal: story.goal,
    mode: story.mode,
    deliverables: story.deliverables.map((item) => ({
      title: item.title,
      summary: item.summary,
    })),
    active: story.active.map((item) => ({
      title: item.title,
      summary: item.summary,
    })),
    done: story.done.map((item) => ({
      title: item.title,
      summary: item.summary,
    })),
    agents: story.agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      role: agent.role,
      focus: agent.focus,
      status: agent.status,
    })),
  };
}

function renderAll() {
  renderTopbar();
  renderStoryList();
  renderBoard();
  renderOverview();
  renderRuntimePanel();
  renderTeamWorkspace();
  renderAgents();
  renderInspector();
  renderComposerHint();
}

function renderStoryHeartbeat(storyId) {
  renderTopbar();

  if (state.ui.view === "history") {
    renderOverview();
  }

  if (storyId === state.selectedStoryId) {
    renderRuntimePanel();
  }
}

function renderStoryContent(storyId) {
  renderTopbar();

  if (state.ui.view === "history") {
    renderOverview();
  }

  if (storyId !== state.selectedStoryId) {
    return;
  }

  renderBoard();
  renderRuntimePanel();
  renderTeamWorkspace();
  renderAgents();
  renderInspector();
}

function renderTopbar() {
  elements.serverPill.textContent = state.serverReady ? "本地服务在线" : "本地服务未连接";
  elements.providerPill.textContent = getProviderPillText(state.ui.provider);

  const runningCount = getRunningStories().length;
  const pausedCount = getPausedStories().length;
  const pillTone = runningCount ? "is-busy" : pausedCount ? "is-paused" : "is-idle";
  elements.activityPill.className = `status-pill subtle ${pillTone}`;
  elements.activityPill.textContent = runningCount
    ? `运行中 ${runningCount} 项`
    : pausedCount
      ? `已中断 ${pausedCount} 项`
      : "当前空闲";
}

function renderStoryList() {
  if (!state.stories.length) {
    elements.storyList.innerHTML = `
      <article class="empty-state-card intro-card">
        <strong>还没有项目故事</strong>
        <span>在中间写一个目标，Codex 会生成第一轮团队判断和交付物。</span>
      </article>
    `;
    return;
  }

  elements.storyList.innerHTML = state.stories
    .map((story) => {
      const active = story.id === state.selectedStoryId;
      const statusClass =
        story.status === "ready" ? "is-ready" : story.status === "paused" ? "is-paused" : "is-running";
      const progressLine = getStoryProgressLine(story);
      return `
        <article class="story-item ${active ? "is-active" : ""}" data-story-id="${story.id}">
          <h3>${escapeHtml(story.title)}</h3>
          <p class="story-subline">${escapeHtml(story.summary)}</p>
          <p class="story-runtime-line">${escapeHtml(progressLine)}</p>
          <div class="story-meta">
            <span class="${statusClass}">${formatStoryStatus(story.status)}</span>
            <span>${formatStoryMode(story.mode)}</span>
            <span>${escapeHtml(story.providerLabel || "Mock")}</span>
            <span>${formatShortDate(story.updatedAt)}</span>
          </div>
          <div class="story-mini-metrics">
            <span>进行中 ${story.active.length}</span>
            <span>已完成 ${story.done.length}</span>
            <span>交付物 ${story.deliverables.length}</span>
          </div>
          <div class="story-actions">
            <button class="story-delete" type="button" data-delete-story="${story.id}">删除</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderOverview() {
  if (!elements.overviewGrid || !elements.overviewStats || !elements.overviewCopy) {
    return;
  }

  const total = state.stories.length;
  const running = getRunningStories().length;
  const paused = getPausedStories().length;
  const ready = state.stories.filter((story) => story.status === "ready").length;

  elements.overviewCopy.textContent = total
    ? `当前共 ${total} 个故事，其中 ${running} 个在跑。你可以直接在这里看进度、看阻塞，并对单个故事继续推进。`
    : "在一个页面查看全部故事的状态、进度、阻塞和最近心跳，避免多个项目互相干扰。";

  elements.overviewStats.innerHTML = [
    { key: "total", label: "全部故事", value: total, tone: "总量" },
    { key: "running", label: "进行中", value: running, tone: "运行" },
    { key: "paused", label: "已中断", value: paused, tone: "阻塞" },
    { key: "ready", label: "已就绪", value: ready, tone: "完成" },
  ]
    .map(
      (item) => `
        <article class="overview-stat overview-stat-${item.key}">
          <span class="overview-stat-tone">${item.tone}</span>
          <strong class="overview-stat-value">${item.value}</strong>
          <span class="overview-stat-label">${item.label}</span>
        </article>
      `,
    )
    .join("");

  if (!total) {
    elements.overviewGrid.innerHTML = `
      <article class="empty-state-card">
        <strong>还没有故事</strong>
        <span>先创建一个目标，这里会开始累计每个项目的状态、进度和阻塞。</span>
      </article>
    `;
    return;
  }

  const orderedStories = [...state.stories].sort((left, right) => {
    return (
      rankStoryStatus(left.status) - rankStoryStatus(right.status) ||
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
    );
  });

  elements.overviewGrid.innerHTML = orderedStories
    .map((story) => {
      const statusClass =
        story.status === "ready" ? "is-ready" : story.status === "paused" ? "is-paused" : "is-running";
      const runtimeMeta = getStoryRuntimeMetaLine(story);
      const latestChat = getStoryLatestChat(story);
      const activeItems = story.active.slice(0, 2);
      const doneItems = story.done.slice(0, 2);
      const deliverable = story.deliverables[0] || null;
      const progressRatio = getStoryProgressRatio(story);
      const agents = story.agents.slice(0, 5);
      const requestKind = getStoryRequestKind(story.id);
      const canContinue = Boolean(
        requestKind || story.pendingJobId || storyHasProgress(story) || story.status === "paused",
      );
      const actionLabel = story.pendingJobId
        ? "重新连接"
        : requestKind === "run"
          ? "启动中"
          : requestKind === "interrupt"
            ? "继续提交中"
            : "继续推进";
      const metrics = [
        { label: "进行中", value: story.active.length },
        { label: "已完成", value: story.done.length },
        { label: "交付物", value: story.deliverables.length },
        { label: "对话", value: story.chat.length },
      ];

      return `
        <article class="overview-card">
          <div class="overview-card-topline">
            <div class="story-meta">
              <span class="${statusClass}">${formatStoryStatus(story.status)}</span>
              <span>${formatStoryMode(story.mode)}</span>
              <span>${escapeHtml(story.providerLabel || "Mock")}</span>
            </div>
            <span class="overview-time">${formatShortDate(story.updatedAt)}</span>
          </div>
          <h3>${escapeHtml(story.title)}</h3>
          <p class="story-subline">${escapeHtml(story.summary || story.goal)}</p>
          <section class="overview-runtime-panel">
            <div class="overview-runtime-topline">
              <strong>${escapeHtml(story.runtimePhase || "当前已就绪")}</strong>
              <span>${escapeHtml(runtimeMeta)}</span>
            </div>
            <div class="overview-progress-bar" aria-hidden="true">
              <span style="width: ${progressRatio}%"></span>
            </div>
            <p class="overview-runtime">${escapeHtml(getStoryProgressLine(story))}</p>
          </section>
          <div class="overview-metrics">
            ${metrics
              .map(
                (metric) => `
                  <div class="overview-metric">
                    <strong>${metric.value}</strong>
                    <span>${metric.label}</span>
                  </div>
                `,
              )
              .join("")}
          </div>
          <div class="overview-detail-grid">
            <section class="overview-section">
              <p class="overview-section-title">当前推进</p>
              ${
                activeItems.length
                  ? `
                    <ul class="overview-list">
                      ${activeItems
                        .map(
                          (item) => `
                            <li>
                              <strong>${escapeHtml(item.title)}</strong>
                              <span>${escapeHtml(item.summary)}</span>
                            </li>
                          `,
                        )
                        .join("")}
                    </ul>
                  `
                  : `<p class="overview-section-empty">当前没有挂起任务。</p>`
              }
            </section>
            <section class="overview-section">
              <p class="overview-section-title">最近更新</p>
              ${
                latestChat
                  ? `
                    <article class="overview-message">
                      <strong>${escapeHtml(latestChat.speaker)}</strong>
                      <span>${escapeHtml(formatActivityNote(latestChat.kind || "update"))}</span>
                      <p>${escapeHtml(latestChat.text)}</p>
                    </article>
                  `
                  : doneItems.length
                    ? `
                      <ul class="overview-list overview-list-compact">
                        ${doneItems
                          .map(
                            (item) => `
                              <li>
                                <strong>${escapeHtml(item.title)}</strong>
                                <span>${escapeHtml(item.summary)}</span>
                              </li>
                            `,
                          )
                          .join("")}
                      </ul>
                    `
                    : `<p class="overview-section-empty">团队还没有输出新的判断。</p>`
              }
            </section>
            <section class="overview-section">
              <p class="overview-section-title">最新交付物</p>
              ${
                deliverable
                  ? `
                    <article class="overview-deliverable">
                      <strong>${escapeHtml(deliverable.title)}</strong>
                      <span>${escapeHtml(formatDeliverableKind(deliverable.kind || "note"))}</span>
                      <p>${escapeHtml(deliverable.summary)}</p>
                    </article>
                  `
                  : `<p class="overview-section-empty">还没有沉淀出交付物。</p>`
              }
            </section>
          </div>
          <div class="overview-agent-strip">
            ${
              agents.length
                ? agents
                    .map(
                      (agent) => {
                        const visual = getRoleVisual(agent.role || "", agent.id || "", agent.name || "");
                        return `
                        <span class="overview-agent-chip has-role-visual" style="${getRoleStyle(visual)}">
                          ${renderRoleAvatar(visual, "overview-agent-avatar")}
                          <strong>${escapeHtml(agent.name)}</strong>
                          <span>${escapeHtml(formatAgentStatus(agent.status || "queued"))}</span>
                        </span>
                      `;
                      },
                    )
                    .join("")
                : `<span class="overview-section-empty">团队角色尚未生成。</span>`
            }
          </div>
          <div class="overview-actions">
            <button class="ghost-button" type="button" data-overview-story="${story.id}">打开故事</button>
            ${
              canContinue
                ? `
                  <button
                    class="accent-button"
                    type="button"
                    data-overview-continue="${story.id}"
                    ${requestKind ? "disabled" : ""}
                  >
                    ${escapeHtml(actionLabel)}
                  </button>
                `
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");
}

function renderBoard() {
  const story = getSelectedStory();

  if (!story) {
    elements.boardTitle.textContent = "还没有故事";
    elements.boardSummary.textContent = "输入目标后，这里会变成一个可推进的项目故事板。";
    renderLane(
      elements.coreLane,
      [
        {
          title: "从一个明确目标开始",
          summary: "例如：帮我做一个帮孩子学习绘本的网站。目标越具体，交付物越可执行。",
          tags: ["步骤 1", "明确目标"],
        },
      ],
      "core",
    );
    renderLane(
      elements.chatLane,
      [
        {
          speaker: "Team Workbench",
          kind: "guide",
          text: "启动后，系统会按目标动态分配项目统筹、技术、设计、用户反馈、市场、财务等角色，把目标拆成判断、任务、风险和交付物。",
        },
      ],
      "chat",
    );
    renderLane(
      elements.activeLane,
      [
        {
          title: "等待启动团队",
          owner: "项目统筹",
          summary: "Codex Local 生成时可能需要 30-90 秒，页面会显示运行状态。",
        },
      ],
      "active",
    );
    renderLane(elements.doneLane, []);
    renderLane(
      elements.deliverableLane,
      [
        {
          id: "guide-deliverable",
          kind: "preview",
          title: "交付物会在这里出现",
          summary: "点击交付物后，右侧阅读器会显示完整 Markdown 内容。",
        },
      ],
      "deliverable",
    );
    syncCounts({ core: 0, chat: 0, active: 0, done: 0, deliverables: 0 });
    elements.exportJson.disabled = true;
    elements.exportMarkdown.disabled = true;
    elements.interruptButton.disabled = true;
    elements.interruptButton.textContent = "发送插话";
    elements.continueStory.classList.add("is-hidden");
    return;
  }

  elements.boardTitle.textContent = story.title;
  elements.boardSummary.textContent = story.summary;
  elements.exportJson.disabled = false;
  elements.exportMarkdown.disabled = false;
  elements.interruptButton.disabled = Boolean(story.pendingJobId || getStoryRequestKind(story.id));
  elements.interruptButton.textContent =
    getStoryRequestKind(story.id) === "interrupt" ? "继续推进中" : "发送插话";

  renderLane(elements.coreLane, story.core, "core");
  renderLane(elements.chatLane, story.chat, "chat");
  renderLane(elements.activeLane, story.active, "active");
  renderLane(elements.doneLane, story.done, "done");
  renderLane(elements.deliverableLane, story.deliverables, "deliverable");

  syncCounts({
    core: story.core.length,
    chat: story.chat.length,
    active: story.active.length,
    done: story.done.length,
    deliverables: story.deliverables.length,
  });
}

function renderTeamWorkspace() {
  if (!elements.teamWorkspace || !elements.teamDrawer) {
    return;
  }

  const story = getSelectedStory();
  const collapsed = Boolean(state.ui.teamDrawerCollapsed);

  elements.teamDrawer.classList.toggle("is-collapsed", collapsed);
  elements.teamDrawerToggle.textContent = collapsed ? "展开团队" : "向左收起";
  elements.teamDrawerToggle.setAttribute("aria-expanded", String(!collapsed));

  if (!story) {
    elements.teamThreadList.innerHTML = `
      <article class="empty-state-card">
        <strong>还没有团队线程</strong>
        <span>先创建一个故事，再按团队或角色查看对话。</span>
      </article>
    `;
    elements.teamThreadTitle.textContent = "全部团队对话";
    elements.teamThreadMeta.textContent = "启动故事后，这里会显示团队与角色线程。";
    elements.teamThreadFeed.innerHTML = `
      <article class="empty-state-card">
        这里会集中显示团队总对话，或某个角色自己的对话线程。
      </article>
    `;
    return;
  }

  const threads = buildTeamThreads(story);
  const validThreadIds = new Set(threads.map((thread) => thread.id));
  if (!validThreadIds.has(story.selectedTeamThreadId)) {
    story.selectedTeamThreadId = "all";
    persistStories();
  }

  const activeThreadId = story.selectedTeamThreadId;
  const activeThread = threads.find((thread) => thread.id === activeThreadId) || threads[0];
  const entries = getTeamThreadEntries(story, activeThread);

  elements.teamThreadList.innerHTML = threads
    .map((thread) => {
      const active = thread.id === activeThread.id;
      return `
        <button
          class="team-thread-item has-role-visual ${active ? "is-active" : ""}"
          type="button"
          data-team-thread="${thread.id}"
          title="${escapeHtml(thread.title)}"
          style="${getRoleStyle(thread.visual)}"
        >
          ${renderRoleAvatar(thread.visual, "team-thread-avatar")}
          <span class="team-thread-copy">
            <strong>${escapeHtml(thread.title)}</strong>
            <span>${escapeHtml(thread.meta)}</span>
          </span>
          <span class="team-thread-count">${thread.count}</span>
        </button>
      `;
    })
    .join("");

  elements.teamThreadTitle.textContent = activeThread.title;
  elements.teamThreadMeta.textContent = activeThread.description;

  if (!entries.length) {
    elements.teamThreadFeed.innerHTML = `
      <article class="empty-state-card">
        这个线程暂时还没有单独对话。等该角色开始发言后，这里会自动出现内容。
      </article>
    `;
    return;
  }

  elements.teamThreadFeed.innerHTML = entries
    .map((entry) => renderChatEntryCard(entry, story))
    .join("");
}

function buildTeamThreads(story) {
  const baseThreads = [
    {
      id: "all",
      title: "全部团队",
      meta: story.chat.length ? "按时间顺序查看全员对话" : "当前还没有团队发言",
      description: `当前共 ${story.chat.length} 条团队更新，可切换到单个角色查看专属线程。`,
      count: story.chat.length,
      visual: {
        key: "all",
        avatar: "全",
        variant: "tile",
        accent: "#6b6a66",
        soft: "#f3f1ed",
        ink: "#474641",
        glow: "rgba(107, 106, 102, 0.16)",
      },
      type: "all",
    },
  ];

  return baseThreads.concat(
    story.agents.map((agent) => {
      const count = story.chat.filter((entry) => entry.agentId === agent.id).length;
      const visual = getRoleVisual(agent.role || "", agent.id || "", agent.name || "");
      return {
        id: `agent:${agent.id}`,
        agentId: agent.id,
        title: agent.name,
        meta: agent.role,
        description: `${agent.role} · ${agent.focus}`,
        count,
        visual,
        type: "agent",
      };
    }),
  );
}

function getTeamThreadEntries(story, thread) {
  if (!story || !thread) {
    return [];
  }

  if (thread.type === "all") {
    return story.chat;
  }

  return story.chat.filter((entry) => entry.agentId === thread.agentId || entry.isHuman);
}

function getRoleVisual(role = "", agentId = "", name = "") {
  const lookupText = `${role} ${agentId} ${name}`.trim();
  const matched = ROLE_VISUALS.find((item) => item.matcher.test(lookupText));

  if (matched) {
    return matched;
  }

  return {
    key: "default",
    avatar: String(name || role || agentId || "队").trim().slice(0, 1) || "队",
    variant: "tile",
    accent: "#4a9e8e",
    soft: "#e8f1ef",
    ink: "#2f776b",
    glow: "rgba(74, 158, 142, 0.2)",
  };
}

function getHumanVisual() {
  return {
    key: "human",
    avatar: "你",
    variant: "orbit",
    accent: "#2b2a28",
    soft: "#f3f1ed",
    ink: "#2b2a28",
    glow: "rgba(43, 42, 40, 0.18)",
  };
}

function getRoleStyle(visual) {
  return [
    `--role-accent:${visual.accent}`,
    `--role-soft:${visual.soft}`,
    `--role-ink:${visual.ink}`,
    `--role-glow:${visual.glow}`,
  ].join(";");
}

function getAgentById(story, agentId) {
  return story?.agents?.find((item) => item.id === agentId) || null;
}

function renderRoleAvatar(visual, extraClass = "") {
  const className = ["role-avatar", `is-${visual.variant || "tile"}`, extraClass]
    .filter(Boolean)
    .join(" ");
  return `<span class="${className}" style="${getRoleStyle(visual)}"><span class="role-avatar-glyph">${escapeHtml(
    visual.avatar,
  )}</span></span>`;
}

function renderOwnerBadge(story, agentId) {
  const agent = getAgentById(story, agentId);
  const name = agent?.name || agentId || "团队成员";
  const visual = getRoleVisual(agent?.role || "", agentId || "", name);
  return `
    <span class="owner-tag role-tag" style="${getRoleStyle(visual)}">
      ${renderRoleAvatar(visual, "owner-avatar")}
      <span>${escapeHtml(name)}</span>
    </span>
  `;
}

function renderChatEntryCard(entry, story) {
  const agent = entry.isHuman ? null : getAgentById(story, entry.agentId);
  const visual = entry.isHuman
    ? getHumanVisual()
    : getRoleVisual(agent?.role || entry.role || "", entry.agentId || "", entry.speaker || "");
  const badge = entry.isHuman ? "人工插话" : formatActivityNote(entry.kind || "update");
  const roleLine = entry.isHuman ? "你" : agent?.role || entry.role || "团队成员";

  return `
    <article class="chat-card ${entry.isHuman ? "human" : ""} has-role-visual" style="${getRoleStyle(visual)}">
      <div class="chat-meta">
        <div class="chat-author">
          ${renderRoleAvatar(visual, "chat-avatar")}
          <div class="chat-author-copy">
            <strong>${escapeHtml(entry.speaker)}</strong>
            <span>${escapeHtml(roleLine)}</span>
          </div>
        </div>
        <span class="chat-kind" style="${getRoleStyle(visual)}">${escapeHtml(badge)}</span>
      </div>
      <p class="card-summary">${escapeHtml(entry.text)}</p>
    </article>
  `;
}

function renderRuntimePanel() {
  const story = getSelectedStory();

  if (!story) {
    elements.storyRuntime.classList.add("is-hidden");
    return;
  }

  elements.storyRuntime.classList.remove("is-hidden");

  const requestKind = getStoryRequestKind(story.id);
  const isSubmitting = Boolean(requestKind) && !story.pendingJobId;
  const isRunning = isStoryBusy(story);
  const isPaused = story.status === "paused";
  const pillTone = isRunning ? "is-busy" : isPaused ? "is-paused" : "is-idle";
  elements.storyRuntimeStatus.className = `runtime-pill ${pillTone}`;
  elements.storyRuntimeStatus.textContent = isSubmitting
    ? "任务提交中"
    : isRunning
      ? "任务进行中"
      : isPaused
        ? "任务已中断"
        : "当前已就绪";

  const elapsedText = story.runtimeStartedAt ? `已运行 ${formatElapsed(story.runtimeStartedAt)}` : "";
  const heartbeatText = story.runtimeHeartbeatAt
    ? `最近心跳 ${formatRelativeTime(story.runtimeHeartbeatAt)}`
    : "";
  const submitText = isSubmitting ? "正在向服务提交本轮任务" : "";
  elements.storyRuntimeMeta.textContent = [submitText, elapsedText, heartbeatText]
    .filter(Boolean)
    .join(" · ");

  if (isSubmitting) {
    elements.storyRuntimeTitle.textContent =
      requestKind === "run" ? "正在创建并提交这个故事" : "正在把续跑指令发给团队";
    elements.storyRuntimeCopy.textContent =
      "请求已发出，拿到任务编号后会自动切换成实时心跳监控，不需要手动刷新。";
  } else if (isRunning) {
    elements.storyRuntimeTitle.textContent =
      story.pendingJobKind === "run" ? "首轮故事仍在生成中" : "当前故事正在继续推进";
    elements.storyRuntimeCopy.textContent =
      story.runtimePhase ||
      "请求仍在进行中。只要这里的心跳还在刷新，就说明本地服务端任务还活着。";
  } else if (isPaused) {
    elements.storyRuntimeTitle.textContent = "上次任务停在断点处";
    elements.storyRuntimeCopy.textContent =
      story.lastError || story.runtimeSummary || "你可以点击“继续推进”，让团队基于当前故事继续往下做。";
  } else {
    elements.storyRuntimeTitle.textContent = "这个故事当前没有挂起任务";
    elements.storyRuntimeCopy.textContent =
      story.runtimeSummary ||
      "如果页面刷新、服务重启或请求中断，可点击“继续推进”从当前故事继续。";
  }

  const showContinue =
    isPaused || Boolean(story.pendingJobId) || Boolean(requestKind) || storyHasProgress(story);
  elements.continueStory.classList.toggle("is-hidden", !showContinue);
  elements.continueStory.disabled = Boolean(requestKind);
  elements.continueStory.textContent = story.pendingJobId
    ? "重新连接"
    : requestKind === "run"
      ? "启动中"
      : requestKind === "interrupt"
        ? "继续推进中"
        : "继续推进";
}

function getStoryLatestChat(story) {
  return story?.chat?.length ? story.chat[story.chat.length - 1] : null;
}

function getStoryRuntimeMetaLine(story) {
  const parts = [];

  if (story.runtimeStartedAt) {
    parts.push(`已运行 ${formatElapsed(story.runtimeStartedAt)}`);
  }

  if (story.runtimeHeartbeatAt) {
    parts.push(`心跳 ${formatRelativeTime(story.runtimeHeartbeatAt)}`);
  }

  return parts.join(" · ") || "等待新一轮推进";
}

function getStoryProgressRatio(story) {
  const totalTaskCount = story.active.length + story.done.length;

  if (!totalTaskCount) {
    return story.deliverables.length ? 100 : story.chat.length ? 42 : 12;
  }

  return Math.max(12, Math.min(100, Math.round((story.done.length / totalTaskCount) * 100)));
}

function renderLane(container, items, type = "generic") {
  if (!items.length) {
    container.innerHTML = `<article class="empty-state-card">当前这条泳道还没有内容。</article>`;
    return;
  }

  if (type === "core") {
    container.innerHTML = items
      .map(
        (item) => `
          <article class="core-card">
            <div class="card-meta detail-badges">
              ${(item.tags || []).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}
            </div>
            <h4>${escapeHtml(item.title)}</h4>
            <p>${escapeHtml(item.summary)}</p>
          </article>
        `,
      )
      .join("");
    return;
  }

  if (type === "chat") {
    const story = getSelectedStory();
    container.innerHTML = items.map((entry) => renderChatEntryCard(entry, story)).join("");
    return;
  }

  if (type === "deliverable") {
    container.innerHTML = items
      .map(
        (item) => `
          <button
            class="deliverable-card ${item.id === (getSelectedStory()?.selectedDeliverableId || "") ? "is-active" : ""}"
            type="button"
            data-deliverable-id="${item.id}"
          >
            <div class="card-meta detail-badges">
              <span>${escapeHtml(formatDeliverableKind(item.kind || "note"))}</span>
            </div>
            <h4>${escapeHtml(item.title)}</h4>
            <p class="card-summary">${escapeHtml(item.summary)}</p>
          </button>
        `,
      )
      .join("");
    return;
  }

  container.innerHTML = items
    .map(
      (item) => `
        <article class="task-card ${type === "done" ? "done" : ""}">
          <div class="card-meta">
            ${renderOwnerBadge(getSelectedStory(), item.owner)}
          </div>
          <h4>${escapeHtml(item.title)}</h4>
          <p class="card-summary">${escapeHtml(item.summary)}</p>
        </article>
      `,
    )
    .join("");
}

function renderAgents() {
  const story = getSelectedStory();

  if (!story) {
    elements.agentList.innerHTML = `<article class="empty-state-card">启动故事后，这里会显示团队分工与状态。</article>`;
    return;
  }

  elements.agentList.innerHTML = story.agents
    .map((agent) => {
      const visual = getRoleVisual(agent.role || "", agent.id || "", agent.name || "");
      return `
        <article class="agent-item has-role-visual" style="${getRoleStyle(visual)}">
          <div class="agent-topline">
            <div class="agent-identity">
              ${renderRoleAvatar(visual, "agent-avatar")}
              <div class="agent-identity-copy">
                <h3>${escapeHtml(agent.name)}</h3>
                <p class="agent-role">${escapeHtml(agent.role)}</p>
              </div>
            </div>
            <span class="owner-tag role-tag" style="${getRoleStyle(visual)}">${escapeHtml(
              formatAgentStatus(agent.status || "queued"),
            )}</span>
          </div>
          <p class="agent-focus">${escapeHtml(agent.focus)}</p>
          <p class="agent-status">${escapeHtml(formatActivityNote(agent.lastNote || "queued"))}</p>
        </article>
      `;
    })
    .join("");
}

function renderInspector() {
  const story = getSelectedStory();

  if (!story || !story.deliverables.length) {
    elements.detailTitle.textContent = "交付物阅读器";
    elements.detailMeta.textContent = "启动项目后，执行简报、任务拆分和规格提纲会在这里展开。";
    elements.detailContent.innerHTML = `
      <div class="reader-empty">
        <p class="eyebrow">阅读视图</p>
        <h1>先创建一个项目故事</h1>
        <p>这里不是普通聊天记录，而是给你长期阅读、复用和导出的交付稿区域。</p>
        <ul>
          <li>左侧切换历史项目</li>
          <li>中间查看团队推进</li>
          <li>右侧沉淀最终文档</li>
        </ul>
      </div>
    `;
    return;
  }

  const deliverable =
    story.deliverables.find((item) => item.id === story.selectedDeliverableId) || story.deliverables[0];

  if (!deliverable) {
    elements.detailTitle.textContent = "选择一个交付物";
    elements.detailMeta.textContent = "交付物摘要会显示在这里。";
    elements.detailContent.innerHTML = `<p class="empty-copy">还没有可查看的交付物。</p>`;
    return;
  }

  if (story.selectedDeliverableId !== deliverable.id) {
    story.selectedDeliverableId = deliverable.id;
    persistStories();
  }
  elements.detailTitle.textContent = deliverable.title;
  elements.detailMeta.textContent = deliverable.summary;
  elements.detailContent.innerHTML = markdownToHtml(deliverable.content || "");
}

function renderDeliverables() {
  renderLane(elements.deliverableLane, getSelectedStory()?.deliverables || [], "deliverable");
}

function renderComposerHint() {
  const providerKind = state.ui.provider.kind;
  const liveMode = providerKind === "openai-compatible" || providerKind === "codex-local";
  const takeover = state.ui.mode === "takeover";
  if (takeover) {
    elements.runHint.textContent = !liveMode
      ? "Takeover 模式先用 Mock 表达接管计划；切到 Live 后会走真实生成。"
      : providerKind === "codex-local"
        ? "Takeover 模式会调用本机 Codex CLI，并可在指定工作目录里读取代码上下文。"
        : "Takeover 模式会把 repo、branch、上下文和约束一起送入真实模型。";
    return;
  }

  elements.runHint.textContent = !liveMode
    ? "当前优先用 Mock 跑工作流；切到 Codex Local 或 OpenAI-compatible 后会走真实生成。"
    : providerKind === "codex-local"
      ? "Run 模式会通过本机已登录的 Codex CLI 生成结果；通常需要几十秒。"
      : "Run 模式会把目标发给真实模型，并把结果推到故事板里。";
}

function syncCounts(counts) {
  elements.coreCount.textContent = String(counts.core);
  elements.chatCount.textContent = String(counts.chat);
  elements.activeCount.textContent = String(counts.active);
  elements.doneCount.textContent = String(counts.done);
  elements.deliverableCount.textContent = String(counts.deliverables);
}

function exportSelectedStoryJson() {
  const story = getSelectedStory();
  if (!story) {
    return;
  }

  downloadTextFile(
    `${slugify(story.title || "story")}.json`,
    JSON.stringify(story, null, 2),
    "application/json",
  );
}

function exportSelectedStoryMarkdown() {
  const story = getSelectedStory();
  if (!story) {
    return;
  }

  const markdown = compileStoryMarkdown(story);
  downloadTextFile(`${slugify(story.title || "story")}.md`, markdown, "text/markdown");
}

async function pingHealth() {
  try {
    const response = await fetch("/api/health");
    if (!response.ok) {
      throw new Error("health check failed");
    }
    const data = await response.json();
    state.serverReady = true;
    state.codexStatus = data?.providers?.codexLocal || null;
  } catch {
    state.serverReady = false;
    state.codexStatus = null;
  }
  renderTopbar();
  syncProviderFields();
}

function setRunState(isRunning) {
  state.running = isRunning;
  elements.runButton.disabled = state.running;
  elements.runButton.textContent = isRunning ? "团队运行中" : "启动团队";

  if (!elements.runProgress) {
    return;
  }

  elements.runProgress.classList.toggle("is-hidden", !isRunning);
  if (!isRunning) {
    return;
  }

  const providerKind = state.ui.provider.kind;
  elements.progressTitle.textContent =
    providerKind === "codex-local"
      ? "Codex Local 正在生成项目故事"
      : providerKind === "openai-compatible"
        ? "模型正在生成项目故事"
        : "Mock 团队正在生成示例故事";
  elements.progressCopy.textContent =
    providerKind === "codex-local"
      ? "正在编排目标、Agent 判断、任务状态和交付物。请保持页面打开，通常需要 30-90 秒。"
      : "正在把输出推到故事板里。";

  renderTopbar();
  renderRuntimePanel();
}

function createId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
}

function getSelectedStory() {
  return getStoryById(state.selectedStoryId);
}

function getStoryById(id) {
  return state.stories.find((story) => story.id === id) || null;
}

function resolveAgentName(agentId) {
  const story = getSelectedStory();
  if (!story) {
    return agentId || "Unknown";
  }

  const agent = story.agents.find((item) => item.id === agentId);
  return agent?.name || agentId || "Unknown";
}

function loadStories() {
  try {
    const raw = localStorage.getItem(STORIES_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeStory) : [];
  } catch {
    return [];
  }
}

function persistStories() {
  localStorage.setItem(STORIES_KEY, JSON.stringify(state.stories));
}

function loadUi() {
  try {
    const raw = localStorage.getItem(UI_KEY);
    if (!raw) {
      return cloneUi(defaultUi);
    }

    const parsed = JSON.parse(raw);
    const providerKind = normalizeProviderKind(parsed?.provider?.kind);
    const providerModel = normalizeProviderModel(providerKind, parsed?.provider?.model);
    return {
      mode: parsed?.mode === "takeover" ? "takeover" : "run",
      view: views.has(parsed?.view) ? parsed.view : "launch",
      teamDrawerCollapsed: Boolean(parsed?.teamDrawerCollapsed),
      provider: {
        kind: providerKind,
        baseUrl: parsed?.provider?.baseUrl || defaultUi.provider.baseUrl,
        model: providerModel,
        workspacePath: parsed?.provider?.workspacePath || "",
      },
    };
  } catch {
    return cloneUi(defaultUi);
  }
}

function saveUi() {
  localStorage.setItem(
    UI_KEY,
    JSON.stringify({
      mode: state.ui.mode,
      view: state.ui.view,
      teamDrawerCollapsed: state.ui.teamDrawerCollapsed,
      provider: state.ui.provider,
    }),
  );
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.hidden = false;

  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
  }

  state.toastTimer = window.setTimeout(() => {
    elements.toast.hidden = true;
  }, 2400);
}

function sleep(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function normalizeProviderKind(value) {
  return value === "codex-local" || value === "openai-compatible" ? value : "mock";
}

function getDefaultModelForKind(kind) {
  return kind === "codex-local" ? "gpt-5.4" : "gpt-4.1-mini";
}

function normalizeProviderModel(kind, model) {
  const candidate = String(model || "").trim();

  if (!candidate) {
    return getDefaultModelForKind(kind);
  }

  if (kind === "codex-local" && /^(gpt-4|o\d|o-|chatgpt)/i.test(candidate)) {
    return getDefaultModelForKind("codex-local");
  }

  return candidate;
}

function getProviderPillText(provider) {
  if (provider.kind === "codex-local") {
    return `Codex · ${provider.model || getDefaultModelForKind("codex-local")}`;
  }

  if (provider.kind === "openai-compatible") {
    return `Live · ${provider.model || getDefaultModelForKind("openai-compatible")}`;
  }

  return "Mock";
}

function syncProviderFields() {
  const kind = normalizeProviderKind(elements.providerKind.value);

  elements.providerBaseUrlField.classList.toggle("is-hidden", kind !== "openai-compatible");
  elements.providerApiKeyField.classList.toggle("is-hidden", kind !== "openai-compatible");
  elements.providerWorkspacePathField.classList.toggle("is-hidden", kind !== "codex-local");
  elements.providerModel.placeholder = getDefaultModelForKind(kind);
  elements.providerModel.value = normalizeProviderModel(kind, elements.providerModel.value);

  if (kind === "mock") {
    elements.providerHelp.textContent = "Mock 不走真实模型，适合先把故事板工作流和交互跑顺。";
    return;
  }

  if (kind === "codex-local") {
    const statusText = state.codexStatus
      ? state.codexStatus.available
        ? `当前状态：${state.codexStatus.summary}`
        : `当前状态异常：${state.codexStatus.reason || state.codexStatus.summary}`
      : "页面会调用本机已登录的 Codex CLI，不在网页里保存任何 Codex 凭据。";

    elements.providerHelp.textContent = `${statusText} 可选填工作目录；留空时只做结构化生成，填入后才允许 Codex 读取该目录的代码上下文。`;
    return;
  }

  elements.providerHelp.textContent =
    "Base URL 和 Model 会记在浏览器里；API Key 默认只留在当前页面内存，不自动持久化。";
}

function formatStoryStatus(status) {
  if (status === "paused") {
    return "已中断";
  }
  return status === "ready" ? "已就绪" : "进行中";
}

function formatStoryMode(mode) {
  return mode === "takeover" ? "接管" : "运行";
}

function rankStoryStatus(status) {
  if (status === "running") {
    return 0;
  }
  if (status === "paused") {
    return 1;
  }
  return 2;
}

function getStoryProgressLine(story) {
  const requestKind = getStoryRequestKind(story.id);

  if (requestKind && !story.pendingJobId) {
    return requestKind === "run"
      ? "正在向服务提交新故事，拿到任务编号后会开始实时轮询。"
      : "正在向服务提交续跑请求，拿到任务编号后会开始实时轮询。";
  }

  if (story.pendingJobId) {
    return `${story.runtimePhase || "任务进行中"} · 最近心跳 ${formatRelativeTime(story.runtimeHeartbeatAt)}`;
  }

  if (story.status === "paused") {
    return story.lastError || story.runtimeSummary || "任务已中断，可稍后继续推进。";
  }

  return story.runtimeSummary || `最近更新于 ${formatShortDate(story.updatedAt)}`;
}

function formatAgentStatus(status) {
  switch (status) {
    case "ready":
      return "已就绪";
    case "working":
      return "执行中";
    case "queued":
      return "待命";
    default:
      return status || "待命";
  }
}

function formatActivityNote(note) {
  switch (note) {
    case "decision":
      return "决策";
    case "analysis":
      return "分析";
    case "plan":
      return "计划";
    case "risk":
      return "风险";
    case "format":
      return "格式处理";
    case "interrupt":
      return "插话";
    case "guide":
      return "引导";
    case "ready":
      return "已就绪";
    case "queued":
      return "等待分配任务";
    case "update":
      return "更新";
    default:
      return note || "等待分配任务";
  }
}

function formatDeliverableKind(kind) {
  switch (kind) {
    case "brief":
      return "执行简报";
    case "plan":
      return "任务拆分";
    case "spec":
      return "规格提纲";
    case "takeover":
      return "接管方案";
    case "update":
      return "调整说明";
    case "codex-text":
      return "原始输出";
    case "preview":
      return "预览";
    case "note":
      return "说明";
    default:
      return kind || "说明";
  }
}

function formatOperationStatus(status) {
  switch (status) {
    case "queued":
      return "等待执行";
    case "running":
      return "运行中";
    case "completed":
      return "已完成";
    case "failed":
      return "已中断";
    default:
      return "当前空闲";
  }
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatShortDate(value) {
  if (!value) {
    return "";
  }
  return new Date(value).toLocaleString("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatElapsed(value) {
  if (!value) {
    return "00:00";
  }

  const elapsedMs = Math.max(0, Date.now() - new Date(value).getTime());
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatRelativeTime(value) {
  if (!value) {
    return "";
  }

  const elapsedMs = Math.max(0, Date.now() - new Date(value).getTime());
  const seconds = Math.floor(elapsedMs / 1000);

  if (seconds < 2) {
    return "刚刚";
  }

  if (seconds < 60) {
    return `${seconds} 秒前`;
  }

  const minutes = Math.floor(seconds / 60);
  return `${minutes} 分钟前`;
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function slugify(text) {
  return String(text || "story")
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function compileStoryMarkdown(story) {
  const chat = story.chat
    .map((entry) => `### ${entry.speaker}\n${entry.text}`)
    .join("\n\n");
  const active = story.active.map((item) => `- ${item.title}：${item.summary}`).join("\n");
  const done = story.done.map((item) => `- ${item.title}：${item.summary}`).join("\n");
  const deliverables = story.deliverables
    .map((item) => `## ${item.title}\n\n${item.summary}\n\n${item.content}`)
    .join("\n\n");

  return [
    `# ${story.title}`,
    "",
    `- 目标：${story.goal}`,
    `- 模式：${formatStoryMode(story.mode)}`,
    `- 提供方：${story.providerLabel || "Mock"}`,
    "",
    "## 核心目标",
    ...(story.core || []).map((item) => `- ${item.title}：${item.summary}`),
    "",
    "## 团队对话",
    chat || "- 暂无",
    "",
    "## 进行中",
    active || "- 暂无",
    "",
    "## 已完成",
    done || "- 暂无",
    "",
    "## 交付物",
    deliverables || "- 暂无",
  ].join("\n");
}

function markdownToHtml(markdown) {
  const source = String(markdown || "").trim();
  if (!source) {
    return `<p class="empty-copy">没有可展示的内容。</p>`;
  }

  const lines = source.split("\n");
  const html = [];
  let paragraphBuffer = [];
  let listType = null;
  let codeBuffer = [];
  let inCodeBlock = false;

  const flushParagraph = () => {
    if (!paragraphBuffer.length) {
      return;
    }
    html.push(`<p>${paragraphBuffer.map(renderInlineMarkdown).join("<br />")}</p>`);
    paragraphBuffer = [];
  };

  const closeList = () => {
    if (!listType) {
      return;
    }
    html.push(`</${listType}>`);
    listType = null;
  };

  const closeCodeBlock = () => {
    html.push(`<pre><code>${escapeHtml(codeBuffer.join("\n"))}</code></pre>`);
    codeBuffer = [];
    inCodeBlock = false;
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      if (inCodeBlock) {
        closeCodeBlock();
      } else {
        flushParagraph();
        closeList();
        inCodeBlock = true;
        codeBuffer = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      closeList();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      closeList();
      const level = Math.min(headingMatch[1].length, 4);
      html.push(`<h${level}>${renderInlineMarkdown(headingMatch[2])}</h${level}>`);
      continue;
    }

    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph();
      if (listType !== "ol") {
        closeList();
        html.push("<ol>");
        listType = "ol";
      }
      html.push(`<li>${renderInlineMarkdown(orderedMatch[2])}</li>`);
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      if (listType !== "ul") {
        closeList();
        html.push("<ul>");
        listType = "ul";
      }
      html.push(`<li>${renderInlineMarkdown(bulletMatch[1])}</li>`);
      continue;
    }

    closeList();
    paragraphBuffer.push(trimmed);
  }

  if (inCodeBlock) {
    closeCodeBlock();
  }
  flushParagraph();
  closeList();

  return html.join("") || `<p class="empty-copy">没有可展示的内容。</p>`;
}

function renderInlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function cloneUi(value) {
  return JSON.parse(JSON.stringify(value));
}
