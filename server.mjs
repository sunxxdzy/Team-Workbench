import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC_DIR = join(ROOT_DIR, "public");
const RUN_SCHEMA_PATH = join(ROOT_DIR, "schemas", "run-result.schema.json");
const INTERRUPT_SCHEMA_PATH = join(ROOT_DIR, "schemas", "interrupt-result.schema.json");
const PORT = Number(process.env.PORT || 3002);
const MAX_BODY_SIZE = 1024 * 1024;
const OPENAI_COMPATIBLE_DEFAULT_MODEL = "gpt-4.1-mini";
const CODEX_DEFAULT_MODEL = "gpt-5.4";
const CODEX_TIMEOUT_MS = 5 * 60 * 1000;
const CODEX_REASONING_EFFORT = "low";
const OUTPUT_CAPTURE_LIMIT = 12_000;
const JOB_RETENTION_MS = 60 * 60 * 1000;
const JOB_LIMIT = 80;
const JOB_HEARTBEAT_MS = 1500;

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const AGENT_TEMPLATE_LIBRARY = [
  {
    key: "lead",
    id: "lead",
    name: "项目统筹",
    role: "项目负责人",
    focus: "锁定目标、范围、优先级与关键取舍",
    aliases: ["lead", "ceo", "founder", "owner", "orchestrator", "director", "项目统筹", "项目负责人", "总负责人"],
  },
  {
    key: "product",
    id: "product",
    name: "产品",
    role: "产品策划负责人",
    focus: "定义需求、流程结构与版本取舍",
    aliases: ["product", "pm", "planner", "strategy", "产品", "策划", "规划", "方案"],
  },
  {
    key: "design",
    id: "design",
    name: "设计",
    role: "设计负责人",
    focus: "界面体验、信息架构与视觉表达",
    aliases: ["design", "designer", "ui", "ux", "brand", "creative", "设计", "视觉", "品牌"],
  },
  {
    key: "cto",
    id: "cto",
    name: "技术",
    role: "技术负责人（CTO）",
    focus: "技术方案、系统架构与工程实现风险",
    aliases: ["cto", "tech", "engineering", "engineer", "builder", "developer", "architect", "技术", "工程", "开发", "架构"],
  },
  {
    key: "market",
    id: "market",
    name: "市场",
    role: "市场增长负责人",
    focus: "定位、传播、获客与转化路径",
    aliases: ["market", "marketing", "growth", "sales", "gtm", "campaign", "市场", "营销", "增长", "推广"],
  },
  {
    key: "feedback",
    id: "feedback",
    name: "用户反馈",
    role: "用户反馈负责人",
    focus: "用户需求、访谈反馈与问题闭环",
    aliases: ["feedback", "customer", "success", "support", "user", "community", "反馈", "用户", "客户", "访谈", "客服"],
  },
  {
    key: "finance",
    id: "finance",
    name: "财务",
    role: "财务评估负责人",
    focus: "预算、成本、定价与投入产出",
    aliases: ["finance", "financial", "budget", "pricing", "roi", "revenue", "monetization", "财务", "预算", "成本", "定价"],
  },
  {
    key: "research",
    id: "research",
    name: "研究",
    role: "研究分析负责人",
    focus: "竞品、数据、趋势与策略依据",
    aliases: ["research", "analyst", "analysis", "insight", "competitive", "researcher", "研究", "分析", "调研", "竞品", "洞察"],
  },
  {
    key: "content",
    id: "content",
    name: "内容",
    role: "内容策划负责人",
    focus: "内容结构、文案表达与学习路径设计",
    aliases: ["content", "editor", "copy", "curriculum", "story", "教育", "内容", "文案", "课程", "绘本", "教学"],
  },
  {
    key: "ops",
    id: "ops",
    name: "运营",
    role: "运营负责人",
    focus: "上线节奏、执行流程与日常运营闭环",
    aliases: ["ops", "operation", "operations", "运营", "执行", "流程", "sop"],
  },
  {
    key: "qa",
    id: "qa",
    name: "质控",
    role: "质量评审负责人",
    focus: "质量、风险、合规与最终验收",
    aliases: ["qa", "review", "reviewer", "quality", "risk", "legal", "compliance", "质控", "评审", "质量", "风险", "合规"],
  },
];

let codexStatusCache = {
  expiresAt: 0,
  value: null,
};

const jobs = new Map();

createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "127.0.0.1"}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }

    await serveStatic(response, url.pathname);
  } catch (error) {
    console.error(error);
    sendJson(response, 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Team Workbench listening on http://127.0.0.1:${PORT}`);
});

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    const codexLocal = await getCodexLocalStatus();
    sendJson(response, 200, {
      ok: true,
      service: "team-workbench",
      port: PORT,
      time: new Date().toISOString(),
      providers: {
        codexLocal,
      },
    });
    return;
  }

  if (request.method === "GET" && url.pathname.startsWith("/api/jobs/")) {
    const jobId = decodeURIComponent(url.pathname.slice("/api/jobs/".length));
    const job = getJob(jobId);

    if (!job) {
      sendJson(response, 404, {
        ok: false,
        error: "任务不存在，可能已经过期或服务已重启。",
      });
      return;
    }

    sendJson(response, 200, {
      ok: true,
      job: serializeJob(job),
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/run") {
    const body = await readJsonBody(request);
    const goal = String(body.goal || "").trim();

    if (!goal) {
      sendJson(response, 400, {
        ok: false,
        error: "请输入目标。",
      });
      return;
    }

    const job = createJob("run", body);
    sendJson(response, 202, {
      ok: true,
      job: serializeJob(job),
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/interrupt") {
    const body = await readJsonBody(request);
    const message = String(body.message || "").trim();

    if (!message) {
      sendJson(response, 400, {
        ok: false,
        error: "插话内容不能为空。",
      });
      return;
    }

    const job = createJob("interrupt", body);
    sendJson(response, 202, {
      ok: true,
      job: serializeJob(job),
    });
    return;
  }

  sendJson(response, 404, {
    ok: false,
    error: "API not found",
  });
}

async function serveStatic(response, rawPath) {
  const requestedPath = rawPath === "/" ? "/index.html" : rawPath;
  const safePath = normalize(requestedPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(PUBLIC_DIR, safePath);
  const extension = extname(filePath);

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    response.end(content);
  } catch {
    if (extension) {
      response.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8",
      });
      response.end("Not Found");
      return;
    }

    const fallback = await readFile(join(PUBLIC_DIR, "index.html"));
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
    });
    response.end(fallback);
  }
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-cache",
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  const chunks = [];
  let received = 0;

  for await (const chunk of request) {
    received += chunk.length;
    if (received > MAX_BODY_SIZE) {
      throw new Error("Request body too large.");
    }
    chunks.push(chunk);
  }

  if (!chunks.length) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function createJob(kind, input) {
  pruneJobs();

  const provider = normalizeProvider(input.provider);
  const now = new Date().toISOString();
  const job = {
    id: createId("job"),
    kind,
    status: "queued",
    phase: createJobPhase(kind, provider.kind, "queued"),
    providerKind: provider.kind,
    providerLabel: createProviderLabel(provider),
    targetTitle:
      kind === "run"
        ? inferStoryTitle(input.goal, input.mode)
        : String(input.story?.title || "故事更新").trim() || "故事更新",
    createdAt: now,
    updatedAt: now,
    startedAt: "",
    heartbeatAt: "",
    finishedAt: "",
    error: "",
    result: null,
  };

  jobs.set(job.id, job);
  void runJob(job.id, kind, input, provider);
  return job;
}

async function runJob(jobId, kind, input, provider) {
  const startedAt = new Date().toISOString();
  updateJob(jobId, {
    status: "running",
    phase: createJobPhase(kind, provider.kind, "running"),
    startedAt,
    heartbeatAt: startedAt,
  });

  const heartbeat = setInterval(() => {
    updateJob(jobId, {
      heartbeatAt: new Date().toISOString(),
    });
  }, JOB_HEARTBEAT_MS);

  try {
    const result = kind === "run" ? await generateRun(input) : await generateInterrupt(input);
    const finishedAt = new Date().toISOString();

    updateJob(jobId, {
      status: "completed",
      phase: createJobPhase(kind, provider.kind, "completed"),
      providerLabel: result?.meta?.providerLabel || createProviderLabel(provider),
      result,
      finishedAt,
      heartbeatAt: finishedAt,
    });
  } catch (error) {
    const finishedAt = new Date().toISOString();
    updateJob(jobId, {
      status: "failed",
      phase: "任务已中断",
      error: error instanceof Error ? error.message : String(error),
      finishedAt,
      heartbeatAt: finishedAt,
    });
  } finally {
    clearInterval(heartbeat);
    pruneJobs();
  }
}

function updateJob(jobId, patch) {
  const current = jobs.get(jobId);
  if (!current) {
    return null;
  }

  const next = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  jobs.set(jobId, next);
  return next;
}

function getJob(jobId) {
  pruneJobs();
  return jobs.get(jobId) || null;
}

function serializeJob(job) {
  return {
    id: job.id,
    kind: job.kind,
    status: job.status,
    phase: job.phase,
    providerKind: job.providerKind,
    providerLabel: job.providerLabel,
    targetTitle: job.targetTitle,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    startedAt: job.startedAt,
    heartbeatAt: job.heartbeatAt,
    finishedAt: job.finishedAt,
    error: job.error,
    result: job.result,
  };
}

function pruneJobs() {
  const now = Date.now();

  for (const [jobId, job] of jobs.entries()) {
    if (!job.finishedAt) {
      continue;
    }

    if (now - new Date(job.finishedAt).getTime() > JOB_RETENTION_MS) {
      jobs.delete(jobId);
    }
  }

  if (jobs.size <= JOB_LIMIT) {
    return;
  }

  const staleJobs = Array.from(jobs.values()).sort((left, right) => {
    return new Date(left.updatedAt).getTime() - new Date(right.updatedAt).getTime();
  });

  while (jobs.size > JOB_LIMIT && staleJobs.length) {
    const job = staleJobs.shift();
    if (job) {
      jobs.delete(job.id);
    }
  }
}

function createJobPhase(kind, providerKind, status) {
  if (status === "queued") {
    return kind === "run" ? "任务已创建，等待执行" : "续跑任务已创建，等待执行";
  }

  if (status === "completed") {
    return kind === "run" ? "首轮输出已完成" : "续跑输出已完成";
  }

  if (providerKind === "codex-local") {
    return kind === "run" ? "Codex Local 正在生成故事板" : "Codex Local 正在继续推进当前故事";
  }

  if (providerKind === "openai-compatible") {
    return kind === "run" ? "模型正在生成故事板" : "模型正在继续推进当前故事";
  }

  return kind === "run" ? "Mock 正在生成示例故事" : "Mock 正在继续推进当前故事";
}

function createId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
}

async function generateRun(input) {
  const mode = input.mode === "takeover" ? "takeover" : "run";
  const provider = normalizeProvider(input.provider);

  if (provider.kind === "codex-local") {
    try {
      return await generateRunWithCodexProvider(input, provider);
    } catch (error) {
      return buildMockRun(input, {
        warning:
          error instanceof Error
            ? `Codex Local 调用失败，已回退到 Mock：${error.message}`
            : "Codex Local 调用失败，已回退到 Mock。",
      });
    }
  }

  if (provider.kind === "openai-compatible") {
    try {
      return await generateRunWithProvider(input, provider);
    } catch (error) {
      const fallback = buildMockRun(input, {
        warning:
          error instanceof Error
            ? `实时生成失败，已回退到 Mock：${error.message}`
            : "实时生成失败，已回退到 Mock。",
      });
      return fallback;
    }
  }

  return buildMockRun(input);
}

async function generateInterrupt(input) {
  const provider = normalizeProvider(input.provider);

  if (provider.kind === "codex-local") {
    try {
      return await generateInterruptWithCodexProvider(input, provider);
    } catch (error) {
      return buildMockInterrupt(input, {
        warning:
          error instanceof Error
            ? `Codex Local 回复失败，已回退到 Mock：${error.message}`
            : "Codex Local 回复失败，已回退到 Mock。",
      });
    }
  }

  if (provider.kind === "openai-compatible") {
    try {
      return await generateInterruptWithProvider(input, provider);
    } catch (error) {
      return buildMockInterrupt(input, {
        warning:
          error instanceof Error
            ? `实时回复失败，已回退到 Mock：${error.message}`
            : "实时回复失败，已回退到 Mock。",
      });
    }
  }

  return buildMockInterrupt(input);
}

function normalizeProvider(rawProvider) {
  const provider = rawProvider || {};
  const kind =
    provider.kind === "codex-local"
      ? "codex-local"
      : provider.kind === "openai-compatible"
        ? "openai-compatible"
        : "mock";
  const defaultModel =
    kind === "codex-local" ? CODEX_DEFAULT_MODEL : OPENAI_COMPATIBLE_DEFAULT_MODEL;
  const requestedModel = String(provider.model || defaultModel).trim();

  return {
    kind,
    baseUrl: String(provider.baseUrl || "https://api.openai.com/v1").trim().replace(/\/$/, ""),
    model: kind === "codex-local" ? normalizeCodexModel(requestedModel) : requestedModel,
    apiKey: String(provider.apiKey || "").trim(),
    workspacePath: String(provider.workspacePath || "").trim(),
  };
}

function normalizeCodexModel(model) {
  const candidate = String(model || "").trim();

  if (!candidate) {
    return CODEX_DEFAULT_MODEL;
  }

  // ChatGPT-account Codex sessions use GPT-5 family models; keep stale API defaults out.
  if (/^(gpt-4|o\d|o-|chatgpt)/i.test(candidate)) {
    return CODEX_DEFAULT_MODEL;
  }

  return candidate;
}

async function generateRunWithProvider(input, provider) {
  if (!provider.apiKey || !provider.baseUrl || !provider.model) {
    throw new Error("OpenAI-compatible 模式缺少 base URL、model 或 API key。");
  }

  const prompt = buildRunPrompt(input);
  const text = await requestChatCompletion({
    provider,
    systemPrompt:
      "你是一个本地 AI 团队工作台的编排器。你需要为多 Agent 故事板返回严格 JSON，不要输出解释，不要输出 Markdown 代码块。",
    userPrompt: prompt,
  });
  const parsed = parseJsonFromText(text);
  return normalizeRunResult(parsed, input, createProviderLabel(provider));
}

async function generateInterruptWithProvider(input, provider) {
  if (!provider.apiKey || !provider.baseUrl || !provider.model) {
    throw new Error("OpenAI-compatible 模式缺少 base URL、model 或 API key。");
  }

  const prompt = buildInterruptPrompt(input);
  const text = await requestChatCompletion({
    provider,
    systemPrompt:
      "你是一个本地 AI 团队工作台的编排器。请根据当前故事状态和新的用户插话，返回严格 JSON，不要输出解释。",
    userPrompt: prompt,
  });
  const parsed = parseJsonFromText(text);
  return normalizeInterruptResult(parsed, input, createProviderLabel(provider));
}

async function generateRunWithCodexProvider(input, provider) {
  const workspacePath = await resolveWorkspacePath(provider.workspacePath);
  const prompt = buildRunPrompt(input, {
    allowWorkspaceInspection: Boolean(provider.workspacePath),
    workspacePath,
  });
  const text = await requestCodexExecution({
    provider,
    prompt,
    schemaPath: RUN_SCHEMA_PATH,
    workspacePath,
  });
  const parsed = parseJsonFromText(text, {
    fallback: () => buildRunResultFromCodexText(text, input),
  });
  return normalizeRunResult(parsed, input, createProviderLabel(provider));
}

async function generateInterruptWithCodexProvider(input, provider) {
  const workspacePath = await resolveWorkspacePath(provider.workspacePath);
  const prompt = buildInterruptPrompt(input, {
    allowWorkspaceInspection: Boolean(provider.workspacePath),
    workspacePath,
  });
  const text = await requestCodexExecution({
    provider,
    prompt,
    schemaPath: INTERRUPT_SCHEMA_PATH,
    workspacePath,
  });
  const parsed = parseJsonFromText(text, {
    fallback: () => buildInterruptResultFromCodexText(text, input),
  });
  return normalizeInterruptResult(parsed, input, createProviderLabel(provider));
}

async function requestCodexExecution({ provider, prompt, schemaPath, workspacePath }) {
  const status = await getCodexLocalStatus();
  if (!status.available) {
    throw new Error(status.reason || "本机 Codex 当前不可用。");
  }

  const tempDir = await mkdtemp(join(tmpdir(), "team-workbench-codex-"));
  const outputPath = join(tempDir, "last-message.txt");

  try {
    await runCommand(
      "codex",
      [
        "exec",
        "--ignore-user-config",
        "--skip-git-repo-check",
        "--sandbox",
        "read-only",
        "--color",
        "never",
        "-C",
        workspacePath,
        "-m",
        provider.model,
        "-c",
        `model_reasoning_effort="${CODEX_REASONING_EFFORT}"`,
        "--output-schema",
        schemaPath,
        "--output-last-message",
        outputPath,
        prompt,
      ],
      {
        cwd: workspacePath,
        timeoutMs: CODEX_TIMEOUT_MS,
      },
    );

    const content = await readFile(outputPath, "utf8");
    if (!content.trim()) {
      throw new Error("Codex 没有返回可解析内容。");
    }

    return content;
  } finally {
    await rm(tempDir, {
      recursive: true,
      force: true,
    });
  }
}

async function getCodexLocalStatus(force = false) {
  const now = Date.now();
  if (!force && codexStatusCache.value && codexStatusCache.expiresAt > now) {
    return codexStatusCache.value;
  }

  let status;

  try {
    const { stdout, stderr } = await runCommand("codex", ["login", "status"], {
      cwd: ROOT_DIR,
      timeoutMs: 15_000,
    });
    const summary = compactText(`${stdout}\n${stderr}`);
    const loggedIn = /logged in/i.test(summary);

    status = {
      installed: true,
      loggedIn,
      available: loggedIn,
      summary: summary || (loggedIn ? "Logged in" : "Not logged in"),
      reason: loggedIn
        ? ""
        : "已检测到本机 Codex CLI，但当前没有登录。请先运行 `codex login` 或打开 Codex App 登录。",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const normalized = message.toLowerCase();
    const installed = !/enoent|not found/.test(normalized);

    status = {
      installed,
      loggedIn: false,
      available: false,
      summary: compactText(message) || "Codex Local unavailable",
      reason: installed
        ? `Codex CLI 状态检查失败：${compactText(message)}`
        : "未检测到本机 Codex CLI。请先安装或打开 Codex App。",
    };
  }

  codexStatusCache = {
    expiresAt: now + 15_000,
    value: status,
  };

  return status;
}

async function resolveWorkspacePath(rawPath) {
  const target = rawPath ? resolve(ROOT_DIR, rawPath) : ROOT_DIR;

  let info;
  try {
    info = await stat(target);
  } catch {
    throw new Error(`Codex 工作目录不存在：${target}`);
  }

  if (!info.isDirectory()) {
    throw new Error(`Codex 工作目录不是文件夹：${target}`);
  }

  return target;
}

function createProviderLabel(provider) {
  if (provider.kind === "codex-local") {
    return `Codex Local · ${provider.model || CODEX_DEFAULT_MODEL}`;
  }

  if (provider.kind === "openai-compatible") {
    return provider.model || "OpenAI-compatible";
  }

  return "Mock";
}

function runCommand(command, args, options = {}) {
  const cwd = options.cwd || ROOT_DIR;
  const timeoutMs = options.timeoutMs || 15_000;

  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      cwd,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;
    let killTimer = null;

    const timer = setTimeout(() => {
      if (settled) {
        return;
      }

      settled = true;
      child.kill("SIGTERM");
      killTimer = setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill("SIGKILL");
        }
      }, 2_000);
      rejectPromise(new Error(`${command} 执行超时。`));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout = appendOutput(stdout, chunk.toString("utf8"));
    });

    child.stderr.on("data", (chunk) => {
      stderr = appendOutput(stderr, chunk.toString("utf8"));
    });

    child.on("error", (error) => {
      if (killTimer) {
        clearTimeout(killTimer);
      }

      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      rejectPromise(error);
    });

    child.on("close", (code) => {
      if (killTimer) {
        clearTimeout(killTimer);
      }

      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);

      if (code === 0) {
        resolvePromise({ stdout, stderr });
        return;
      }

      rejectPromise(createCommandError(command, code, stdout, stderr));
    });
  });
}

function createCommandError(command, code, stdout, stderr) {
  const raw = `${stderr || ""}\n${stdout || ""}`.trim();
  const extracted = extractUpstreamError(raw);
  const message = extracted || compactText(raw) || `${command} 退出码 ${code}`;

  return new Error(message);
}

function extractUpstreamError(raw) {
  if (!raw) {
    return "";
  }

  const errorLine = raw
    .split(/\r?\n/)
    .reverse()
    .find((line) => line.includes("ERROR:"));

  if (errorLine) {
    const jsonStart = errorLine.indexOf("{");
    if (jsonStart !== -1) {
      try {
        const parsed = JSON.parse(errorLine.slice(jsonStart));
        const message = parsed?.error?.message || parsed?.message;
        if (message) {
          return formatCodexErrorMessage(String(message));
        }
      } catch {
        // Fall through to regex extraction below.
      }
    }
  }

  const messageMatch = raw.match(/"message"\s*:\s*"([^"]+)"/);
  if (messageMatch?.[1]) {
    return formatCodexErrorMessage(messageMatch[1]);
  }

  return "";
}

function formatCodexErrorMessage(message) {
  if (/model is not supported when using Codex with a ChatGPT account/i.test(message)) {
    return `${message} 请在 Codex Local 中使用 ${CODEX_DEFAULT_MODEL}。`;
  }

  return compactText(message);
}

function appendOutput(current, nextChunk) {
  const next = `${current}${nextChunk}`;
  return next.length > OUTPUT_CAPTURE_LIMIT ? next.slice(-OUTPUT_CAPTURE_LIMIT) : next;
}

async function requestChatCompletion({ provider, systemPrompt, userPrompt }) {
  const endpoint = `${provider.baseUrl}/chat/completions`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0.7,
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`上游接口 ${response.status}: ${compactText(errorText)}`);
  }

  const data = await response.json();
  const choice = data?.choices?.[0]?.message?.content;
  const text =
    typeof choice === "string"
      ? choice
      : Array.isArray(choice)
        ? choice
            .map((part) => {
              if (typeof part === "string") {
                return part;
              }
              return part?.text || "";
            })
            .join("")
        : "";

  if (!text) {
    throw new Error("上游接口没有返回可解析内容。");
  }

  return text;
}

function buildRunPrompt(input, options = {}) {
  const goal = String(input.goal || "").trim();
  const mode = input.mode === "takeover" ? "takeover" : "run";
  const repo = String(input.repo || "").trim();
  const branch = String(input.branch || "").trim();
  const context = String(input.context || "").trim();
  const constraints = String(input.constraints || "").trim();
  const workspaceNote = options.allowWorkspaceInspection
    ? `
当前工作目录：
${options.workspacePath || ROOT_DIR}

如果这个目录里存在相关代码、文档或素材，你可以按需读取来理解上下文；但最终回复仍然必须是一个 JSON 对象。
`
    : "";

  return `
请基于下面的任务生成一个适合本地“多 Agent 故事板”的结构化结果。

目标：
${goal}

模式：
${mode}

接管仓库：
${repo || "无"}

接管分支：
${branch || "无"}

当前上下文：
${context || "无"}

约束：
${constraints || "无"}

${workspaceNote}

请只返回 JSON，对应结构如下：
{
  "title": "故事标题",
  "summary": "一句话总结",
  "agents": [
    {"id":"lead","name":"项目统筹","role":"项目负责人","focus":"...","status":"queued"},
    {"id":"design","name":"设计","role":"设计负责人","focus":"...","status":"queued"},
    {"id":"cto","name":"技术","role":"技术负责人（CTO）","focus":"...","status":"queued"},
    {"id":"feedback","name":"用户反馈","role":"用户反馈负责人","focus":"...","status":"queued"},
    {"id":"market","name":"市场","role":"市场增长负责人","focus":"...","status":"queued"},
    {"id":"finance","name":"财务","role":"财务评估负责人","focus":"...","status":"queued"}
  ],
  "core": {
    "title": "核心目标标题",
    "summary": "核心目标说明",
    "tags": ["标签1", "标签2", "标签3"]
  },
  "messages": [
    {"agentId":"lead","kind":"decision","text":"..."},
    {"agentId":"feedback","kind":"analysis","text":"..."},
    {"agentId":"design","kind":"plan","text":"..."},
    {"agentId":"finance","kind":"risk","text":"..."}
  ],
  "active": [
    {"id":"task-1","title":"...","owner":"lead","summary":"..."},
    {"id":"task-2","title":"...","owner":"feedback","summary":"..."},
    {"id":"task-3","title":"...","owner":"design","summary":"..."}
  ],
  "done": [
    {"id":"done-1","title":"...","owner":"feedback","summary":"..."},
    {"id":"done-2","title":"...","owner":"finance","summary":"..."}
  ],
  "deliverables": [
    {"id":"brief","title":"执行简报","kind":"brief","summary":"...","content":"Markdown"},
    {"id":"plan","title":"任务拆分","kind":"plan","summary":"...","content":"Markdown"},
    {"id":"artifact","title":"首版交付提纲","kind":"spec","summary":"...","content":"Markdown"}
  ]
}

要求：
1. 内容全部用简体中文。
2. agents 需要根据任务动态选择 4 到 6 个角色，不要固定死，只在确实需要时再加入设计、技术（CTO）、市场、用户反馈、财务、内容、研究、运营、质控等角色。
3. agents 里的 name 和 role 必须使用中文；id 保持简短英文即可。
4. messages、active、done 里的 agentId / owner 必须引用 agents 里已经出现的 id。
5. 结果适合独立开发者自己使用，避免空话。
6. deliverables 的 content 用 Markdown，尽量可执行。
7. 不要输出多余字段。
`.trim();
}

function buildInterruptPrompt(input, options = {}) {
  const message = String(input.message || "").trim();
  const story = input.story || {};
  const agents = Array.isArray(story.agents) ? story.agents : [];
  const deliverables = Array.isArray(story.deliverables) ? story.deliverables : [];
  const active = Array.isArray(story.active) ? story.active : [];
  const done = Array.isArray(story.done) ? story.done : [];
  const workspaceNote = options.allowWorkspaceInspection
    ? `
当前工作目录：
${options.workspacePath || ROOT_DIR}

如有必要，你可以读取当前目录里的文件来理解上下文，但最终只返回一个 JSON 对象。
`
    : "";

  return `
你会收到一个当前故事状态和一条新的“人类插话”。请返回适合继续播放到故事板里的 JSON。

故事标题：
${story.title || "未命名故事"}

故事目标：
${story.goal || ""}

当前进行中事项：
${active.map((item) => `- ${item.title}: ${item.summary}`).join("\n") || "无"}

当前已完成事项：
${done.map((item) => `- ${item.title}: ${item.summary}`).join("\n") || "无"}

现有交付物：
${deliverables.map((item) => `- ${item.title}: ${item.summary}`).join("\n") || "无"}

现有团队成员：
${agents.map((agent) => `- ${agent.id}: ${agent.name} / ${agent.role} / ${agent.focus}`).join("\n") || "无"}

新的插话：
${message}

${workspaceNote}

请只返回 JSON：
{
  "messages": [
    {"agentId":"lead","kind":"decision","text":"..."},
    {"agentId":"design","kind":"plan","text":"..."}
  ],
  "active": [
    {"id":"task-new-1","title":"...","owner":"design","summary":"..."}
  ],
  "done": [
    {"id":"done-new-1","title":"...","owner":"lead","summary":"..."}
  ],
  "deliverables": [
    {"id":"delta-1","title":"调整说明","kind":"update","summary":"...","content":"Markdown"}
  ]
}

要求：
1. 内容全部用简体中文。
2. messages、active、done 里的 agentId / owner 必须使用“现有团队成员”里的 id，不要新造角色。
3. 角色名称与角色职责保持中文语境，不要切回英文职位。
4. 重点回应用户插话，而不是重复之前内容。
5. 若插话带来范围变化，deliverables 必须补一个“调整说明”或“新计划”。
6. 不要输出多余字段。
`.trim();
}

function parseJsonFromText(text, options = {}) {
  const parsed = parseStructuredJsonObject(text);
  if (parsed) {
    return parsed;
  }

  if (typeof options.fallback === "function") {
    return options.fallback();
  }

  throw new Error("模型返回中没有找到 JSON 对象。");
}

function parseStructuredJsonObject(text) {
  const raw = String(text || "").trim();
  if (!raw) {
    return null;
  }

  const candidates = [raw];
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    candidates.push(fenced[1].trim());
  }

  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(raw.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    const parsed = parsePossiblyEncodedJson(candidate);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  }

  return null;
}

function parsePossiblyEncodedJson(candidate) {
  let parsed;

  try {
    parsed = JSON.parse(candidate);
  } catch {
    return null;
  }

  for (let index = 0; index < 2 && typeof parsed === "string"; index += 1) {
    const nested = parsed.trim();
    if (!nested) {
      return null;
    }

    try {
      parsed = JSON.parse(nested);
    } catch {
      break;
    }
  }

  return parsed;
}

function buildRunResultFromCodexText(text, input) {
  const safeText = compactText(text) || "Codex Local 返回了文本结果，但没有返回结构化 JSON。";
  const agents = normalizeAgents(null, input);
  const cast = buildTeamCast(agents, input);

  return {
    title: inferStoryTitle(input.goal, input.mode),
    summary: "Codex Local 已返回内容，但本次输出不是结构化 JSON，已封装为交付物。",
    agents,
    core: {
      title: inferStoryTitle(input.goal, input.mode),
      summary: createSummaryLine(input.goal, input.mode),
      tags: ["Codex Local", "非结构化输出", "待整理"],
    },
    messages: [
      {
        agentId: cast.review?.id || agents[0]?.id || "lead",
        kind: "format",
        text: "Codex Local 本次没有按 JSON schema 返回，系统已保留原始输出，避免丢失内容。",
      },
    ],
    active: [
      {
        id: "task-structure-output",
        title: "整理 Codex 原始输出",
        owner: cast.delivery?.id || agents[0]?.id || "lead",
        summary: "把这次 Codex 返回的文本整理成可执行计划或正式交付物。",
      },
    ],
    done: [
      {
        id: "done-preserve-output",
        title: "保留原始输出",
        owner: cast.review?.id || agents[0]?.id || "lead",
        summary: "已阻止因非 JSON 输出直接回退到 Mock，保留了 Codex Local 的真实结果。",
      },
    ],
    deliverables: [
      {
        id: "codex-raw-output",
        title: "Codex 原始输出",
        kind: "codex-text",
        summary: "Codex Local 返回了文本内容，但不是可直接解析的 JSON。",
        content: `# Codex 原始输出\n\n${safeText}`,
      },
    ],
  };
}

function buildInterruptResultFromCodexText(text, input) {
  const safeText = compactText(text) || "Codex Local 返回了文本结果，但没有返回结构化 JSON。";
  const agents = normalizeAgents(input.story?.agents, input.story || input);
  const cast = buildTeamCast(agents, input.story || input);

  return {
    messages: [
      {
        agentId: cast.review?.id || agents[0]?.id || "lead",
        kind: "format",
        text: "Codex Local 本次插话回复不是结构化 JSON，系统已保留原始输出。",
      },
    ],
    active: [
      {
        id: `task-format-${Date.now()}`,
        title: "整理插话回复",
        owner: cast.delivery?.id || agents[0]?.id || "lead",
        summary: "将 Codex 原始回复整理成故事板可继续推进的任务。",
      },
    ],
    done: [
      {
        id: `done-preserve-${Date.now()}`,
        title: "保留插话输出",
        owner: cast.review?.id || agents[0]?.id || "lead",
        summary: "已保留 Codex Local 的真实文本输出，避免直接丢失上下文。",
      },
    ],
    deliverables: [
      {
        id: `codex-raw-${Date.now()}`,
        title: "Codex 插话原始输出",
        kind: "codex-text",
        summary: "Codex Local 返回了文本内容，但不是可直接解析的 JSON。",
        content: `# Codex 插话原始输出\n\n${safeText}`,
      },
    ],
  };
}

function normalizeRunResult(parsed, input, providerLabel) {
  const agents = normalizeAgents(parsed.agents, input);
  const core = normalizeCore(parsed.core, input);
  const messages = normalizeMessages(parsed.messages, agents);
  const active = normalizeCards(parsed.active, "active", agents);
  const done = normalizeCards(parsed.done, "done", agents);
  const deliverables = normalizeDeliverables(parsed.deliverables);

  return {
    title: String(parsed.title || inferStoryTitle(input.goal, input.mode)).trim(),
    summary: String(parsed.summary || createSummaryLine(input.goal, input.mode)).trim(),
    agents,
    core,
    timeline: assembleTimeline({ agents, messages, active, done, deliverables }),
    meta: {
      providerLabel,
      providerMode: "live",
    },
  };
}

function normalizeInterruptResult(parsed, input, providerLabel) {
  const storyAgents = normalizeAgents(input.story?.agents, input.story || input);
  const messages = normalizeMessages(parsed.messages, storyAgents);
  const active = normalizeCards(parsed.active, "active", storyAgents);
  const done = normalizeCards(parsed.done, "done", storyAgents);
  const deliverables = normalizeDeliverables(parsed.deliverables);

  return {
    title: input.story?.title || "故事更新",
    summary: `团队已根据新的插话调整执行方向。`,
    timeline: assembleTimeline({
      agents: storyAgents,
      messages,
      active,
      done,
      deliverables,
      interrupt: true,
    }),
    meta: {
      providerLabel,
      providerMode: "live",
    },
  };
}

function normalizeAgents(rawAgents, context = {}) {
  const fallback = inferTeamBlueprint(context.goal || context.message || "", context.mode || "run");

  if (!Array.isArray(rawAgents) || !rawAgents.length) {
    return fallback;
  }

  return rawAgents.slice(0, 6).map((agent, index) => {
    const matchedTemplate = matchAgentTemplate(agent);
    const fallbackTemplate = fallback[index] || fallback[fallback.length - 1];
    const rawName = String(agent?.name || "").trim();
    const rawRole = String(agent?.role || "").trim();

    return {
      id: String(agent.id || fallbackTemplate?.id || `agent-${index + 1}`),
      name:
        rawName && hasChinese(rawName)
          ? rawName
          : matchedTemplate?.name || fallbackTemplate?.name || `角色 ${index + 1}`,
      role:
        rawRole && hasChinese(rawRole)
          ? rawRole
          : matchedTemplate?.role || fallbackTemplate?.role || "协作负责人",
      focus: String(
        agent.focus ||
          matchedTemplate?.focus ||
          fallbackTemplate?.focus ||
          "推进当前工作并与其他角色协同",
      ),
      status: String(agent.status || "queued"),
    };
  });
}

function hasChinese(value) {
  return /[\u4e00-\u9fff]/.test(String(value || ""));
}

function getAgentTemplate(key) {
  return AGENT_TEMPLATE_LIBRARY.find((template) => template.key === key) || null;
}

function matchAgentTemplate(agentOrValue) {
  const haystack = compactText(
    typeof agentOrValue === "string"
      ? agentOrValue
      : [
          agentOrValue?.id,
          agentOrValue?.name,
          agentOrValue?.role,
          agentOrValue?.focus,
        ]
          .filter(Boolean)
          .join(" "),
  ).toLowerCase();

  if (!haystack) {
    return null;
  }

  let matchedTemplate = null;
  let matchedScore = 0;

  AGENT_TEMPLATE_LIBRARY.forEach((template) => {
    const score = template.aliases.reduce((total, alias) => {
      return total + (haystack.includes(alias.toLowerCase()) ? 1 : 0);
    }, 0);

    if (score > matchedScore) {
      matchedTemplate = template;
      matchedScore = score;
    }
  });

  return matchedTemplate;
}

function inferTeamBlueprint(goal, mode) {
  const text = String(goal || "").toLowerCase();
  const isTakeover = mode === "takeover";
  const matchesAny = (patterns) => patterns.some((pattern) => pattern.test(text));

  const needsInterface = matchesAny([
    /网站/,
    /官网/,
    /landing/,
    /页面/,
    /界面/,
    /\bui\b/,
    /\bux\b/,
    /设计/,
    /品牌/,
    /视觉/,
    /首屏/,
    /小程序/,
    /\bapp\b/,
  ]);
  const needsEngineering =
    isTakeover ||
    needsInterface ||
    matchesAny([
      /代码/,
      /仓库/,
      /repo/,
      /前端/,
      /后端/,
      /react/,
      /next/,
      /node/,
      /api/,
      /接口/,
      /数据库/,
      /系统/,
      /工具/,
      /平台/,
      /自动化/,
      /workflow/,
      /agent/,
      /mcp/,
      /工程/,
    ]);
  const needsContent = matchesAny([
    /内容/,
    /文案/,
    /教育/,
    /学习/,
    /课程/,
    /绘本/,
    /故事/,
    /儿童/,
    /孩子/,
    /阅读/,
    /教材/,
    /知识库/,
    /教学/,
  ]);
  const needsResearch = matchesAny([
    /研究/,
    /分析/,
    /报告/,
    /竞品/,
    /调研/,
    /洞察/,
    /策略/,
    /benchmark/,
  ]);
  const needsMarket =
    needsInterface ||
    matchesAny([
      /市场/,
      /营销/,
      /增长/,
      /转化/,
      /获客/,
      /推广/,
      /投放/,
      /品牌/,
      /campaign/,
      /gtm/,
    ]);
  const needsFeedback =
    needsInterface ||
    needsContent ||
    matchesAny([
      /用户/,
      /反馈/,
      /访谈/,
      /家长/,
      /学生/,
      /老师/,
      /客服/,
      /体验/,
      /留存/,
      /社区/,
      /评论/,
    ]);
  const needsFinance = matchesAny([
    /财务/,
    /预算/,
    /成本/,
    /定价/,
    /收费/,
    /roi/,
    /回本/,
    /营收/,
    /利润/,
    /商业化/,
    /现金流/,
  ]);
  const needsOps = matchesAny([
    /运营/,
    /流程/,
    /执行/,
    /sop/,
    /排期/,
    /发布/,
    /自动化/,
  ]);

  const candidates = [
    { key: "cto", score: needsEngineering ? 5 : 0 },
    { key: "design", score: needsInterface ? 4 : 0 },
    { key: "content", score: needsContent ? 4 : 0 },
    { key: "market", score: needsMarket ? 3 : 0 },
    { key: "feedback", score: needsContent ? 4 : needsFeedback ? 3 : 1 },
    { key: "research", score: needsResearch ? 3 : 0 },
    { key: "finance", score: needsFinance ? 4 : 0 },
    { key: "ops", score: needsOps ? 2 : 0 },
    { key: "product", score: 2 },
  ];

  const selectedKeys = ["lead"];
  const pushUnique = (key) => {
    if (key && !selectedKeys.includes(key)) {
      selectedKeys.push(key);
    }
  };

  candidates
    .filter((candidate) => candidate.score > 0)
    .sort((left, right) => right.score - left.score)
    .forEach((candidate) => {
      if (selectedKeys.length < 5) {
        pushUnique(candidate.key);
      }
    });

  ["product", "cto", "design", "feedback", "research", "content", "market", "finance", "ops"].forEach(
    (key) => {
      if (selectedKeys.length < 5) {
        pushUnique(key);
      }
    },
  );

  pushUnique("qa");

  return selectedKeys.slice(0, 6).map((key) => {
    const template = getAgentTemplate(key);
    return {
      id: template?.id || key,
      name: template?.name || "角色",
      role: template?.role || "协作负责人",
      focus: template?.focus || "推进当前工作并与其他角色协同",
      status: "queued",
    };
  });
}

function normalizeAgentReference(value, agents, fallbackIndex = 0) {
  if (!Array.isArray(agents) || !agents.length) {
    return String(value || "lead");
  }

  const requested = String(value || "").trim();
  if (requested && agents.some((agent) => agent.id === requested)) {
    return requested;
  }

  const matchedTemplate = matchAgentTemplate(requested);
  if (matchedTemplate) {
    const matchedAgent = agents.find((agent) => matchAgentTemplate(agent)?.key === matchedTemplate.key);
    if (matchedAgent) {
      return matchedAgent.id;
    }
  }

  return agents[fallbackIndex % agents.length]?.id || agents[0]?.id || requested || "lead";
}

function selectTeamAgent(agents, preferredKeys, excludeIds = []) {
  const excluded = new Set(excludeIds);

  for (const key of preferredKeys || []) {
    const matched = agents.find(
      (agent) => !excluded.has(agent.id) && matchAgentTemplate(agent)?.key === key,
    );
    if (matched) {
      return matched;
    }
  }

  return agents.find((agent) => !excluded.has(agent.id)) || agents[0] || null;
}

function claimTeamAgent(agents, preferredKeys, usedIds) {
  const agent = selectTeamAgent(agents, preferredKeys, Array.from(usedIds || []));
  if (agent) {
    usedIds.add(agent.id);
  }
  return agent;
}

function buildTeamCast(agents, context = {}) {
  const usedIds = new Set();
  const rawText = String(context.goal || context.message || "").toLowerCase();
  const educational = /绘本|学习|教育|课程|孩子|儿童|阅读|教材|内容/.test(rawText);
  const financial = /财务|预算|成本|定价|收费|roi|回本|营收|利润|商业化/.test(rawText);
  const growth = /市场|营销|增长|转化|获客|推广|投放|品牌/.test(rawText);
  const focus = inferFocus(context.goal || context.message || "", context.mode || "run");

  const lead = claimTeamAgent(agents, ["lead", "product"], usedIds);
  const insight = claimTeamAgent(
    agents,
    financial
      ? ["finance", "market", "feedback", "research", "product", "content"]
      : focus.primary === "研究分析"
        ? ["research", "market", "feedback", "content", "finance", "product"]
        : growth
          ? ["market", "feedback", "research", "content", "finance", "product"]
          : educational
            ? ["feedback", "content", "research", "market", "product"]
            : ["feedback", "research", "market", "content", "product", "finance"],
    usedIds,
  );
  const delivery = claimTeamAgent(
    agents,
    focus.primary === "产品界面"
      ? ["design", "cto", "content", "product", "ops"]
      : focus.primary === "工程交付"
        ? ["cto", "product", "design", "ops", "content"]
        : focus.primary === "自动化流程"
          ? ["ops", "cto", "product", "design", "content"]
          : educational
            ? ["content", "design", "cto", "product", "ops"]
            : ["product", "cto", "design", "content", "ops"],
    usedIds,
  );
  const review = claimTeamAgent(
    agents,
    financial ? ["finance", "qa", "feedback", "lead"] : ["qa", "finance", "feedback", "lead"],
    usedIds,
  );

  return {
    lead: lead || agents[0] || null,
    insight: insight || agents[0] || null,
    delivery: delivery || agents[0] || null,
    review: review || agents[0] || null,
  };
}

function normalizeCore(rawCore, input) {
  return {
    id: "core-goal",
    title: String(rawCore?.title || inferStoryTitle(input.goal, input.mode)).trim(),
    summary: String(rawCore?.summary || createSummaryLine(input.goal, input.mode)).trim(),
    tags: Array.isArray(rawCore?.tags) ? rawCore.tags.slice(0, 4).map(String) : defaultTags(input),
  };
}

function normalizeMessages(rawMessages, agents) {
  if (!Array.isArray(rawMessages) || !rawMessages.length) {
    return [];
  }

  return rawMessages.map((entry, index) => {
    const agentId = normalizeAgentReference(entry.agentId, agents, index);
    const agent = agents.find((item) => item.id === agentId) || agents[0];

    return {
      id: `${agentId}-msg-${index + 1}`,
      agentId,
      speaker: agent?.name || "Agent",
      role: agent?.role || "",
      kind: String(entry.kind || "update"),
      text: compactText(String(entry.text || "")),
    };
  });
}

function normalizeCards(rawCards, prefix, agents) {
  if (!Array.isArray(rawCards) || !rawCards.length) {
    return [];
  }

  return rawCards.map((card, index) => ({
    id: String(card.id || `${prefix}-${index + 1}`),
    title: compactText(String(card.title || `${prefix} ${index + 1}`)),
    owner: normalizeAgentReference(card.owner, agents, index),
    summary: compactText(String(card.summary || "")),
  }));
}

function normalizeDeliverables(rawDeliverables) {
  if (!Array.isArray(rawDeliverables) || !rawDeliverables.length) {
    return [];
  }

  return rawDeliverables.map((item, index) => ({
    id: String(item.id || `deliverable-${index + 1}`),
    title: compactText(String(item.title || `交付物 ${index + 1}`)),
    kind: String(item.kind || "note"),
    summary: compactText(String(item.summary || "")),
    content: String(item.content || "").trim(),
  }));
}

function assembleTimeline({ agents, messages, active, done, deliverables, interrupt = false }) {
  const timeline = [];
  const orderedAgents = agents.map((agent) => agent.id);

  messages.forEach((message, index) => {
    timeline.push({
      type: "agent",
      agentId: message.agentId || orderedAgents[index % orderedAgents.length],
      status: "working",
      note: message.kind,
    });
    timeline.push({
      type: "chat",
      entry: message,
    });

    const relatedActive = active[index];
    if (relatedActive) {
      timeline.push({
        type: "active",
        card: relatedActive,
      });
    }
  });

  done.forEach((card) => {
    timeline.push({
      type: "done",
      card,
    });
  });

  deliverables.forEach((item) => {
    timeline.push({
      type: "deliverable",
      item,
    });
  });

  if (!interrupt) {
    agents.forEach((agent) => {
      timeline.push({
        type: "agent",
        agentId: agent.id,
        status: "ready",
        note: "ready",
      });
    });
  }

  return timeline;
}

function describeRoleWork(agent, focus, input) {
  switch (matchAgentTemplate(agent)?.key) {
    case "design":
      return "先把信息架构、阅读路径和关键页面骨架做清楚，让用户一眼知道下一步该做什么。";
    case "cto":
      return input.mode === "takeover"
        ? "先梳理可接管的模块边界、运行条件与技术风险，再确定第一轮改造切口。"
        : "先搭可本地运行的执行骨架，保证生成、插话和交付物流转能闭环。";
    case "market":
      return "先明确价值主张、入口渠道和转化动作，避免页面只展示能力、不承接需求。";
    case "feedback":
      return "先收紧目标用户、关键痛点和验证方式，保证第一版不是自说自话。";
    case "finance":
      return "先算清首版成本、投入产出和长期维护负担，避免越做越重。";
    case "research":
      return "先把场景、竞品和判断依据拆开，确保每个结论都能回到证据。";
    case "content":
      return "先搭内容骨架、学习路径和关键文案表达，让交付物本身更容易被理解和复用。";
    case "ops":
      return "先把触发、执行和结果回流设计清楚，避免流程断在中间。";
    case "product":
      return "先把核心流程、边界和版本顺序压平，让第一版范围稳定下来。";
    case "qa":
      return "先补齐风险清单、验收条件和质量底线，避免上线后返工。";
    default:
      return `围绕 ${focus.primary} 主线推进，并兼顾 ${focus.secondary}。`;
  }
}

function describeInsightMessage(agent) {
  switch (matchAgentTemplate(agent)?.key) {
    case "market":
      return "从市场和增长角度看，先把价值主张、入口路径和转化动作讲清楚，否则流量来了也接不住。";
    case "feedback":
      return "从用户反馈角度看，先确认核心用户是谁、最常见痛点是什么，再决定第一版到底保留哪些能力。";
    case "content":
      return "从内容策划角度看，先定义内容骨架、表达层次和学习路径，避免上线后只有功能没有可用内容。";
    case "research":
      return "从研究分析角度看，先把场景、竞品和结论拆开，避免一开始就凭直觉堆功能。";
    case "finance":
      return "从财务评估角度看，先压低首版成本和维护负担，确保这套工具你自己能长期用下去。";
    default:
      return "从使用场景看，真正需要的是一套能持续推进任务、看见产出、还能随时插话修正方向的工作台。";
  }
}

function describeDeliveryMessage(agent, input) {
  switch (matchAgentTemplate(agent)?.key) {
    case "design":
      return "建议先重做信息架构和主页面节奏，让目标、团队状态和交付物阅读路径更清楚。";
    case "cto":
      return input.mode === "takeover"
        ? "建议先做一轮可回滚的接管改造：保留 repo、branch、上下文与约束，把改动切在最小可验证范围内。"
        : "建议先做本地优先的 Web 工具：保留故事板、多 Agent、交付物和插话，复杂的云端能力先不做。";
    case "content":
      return "建议先把执行简报、任务拆分和首版规格做成一组一致的内容骨架，保证后续改动不需要反复重写。";
    case "ops":
      return "建议先把启动、更新、导出三条关键流程打通，再考虑更复杂的自动化编排。";
    case "product":
      return "建议先以最小闭环为标准搭出首版，优先保证目标输入、执行推进和交付沉淀三件事。";
    default:
      return "建议先按最小闭环落地首版，别把会跑的工作台一上来做成复杂平台。";
  }
}

function describeReviewMessage(agent) {
  switch (matchAgentTemplate(agent)?.key) {
    case "finance":
      return "最大风险是投入产出失衡。第一版如果铺太宽，你很快就会承担持续维护成本。";
    case "feedback":
      return "最大风险是没有先验证真实用户和真实需求，结果做出一个只有你能解释的工具。";
    case "qa":
      return "最大风险是范围膨胀。第一版应避免把“会跑的工作台”做成“完整平台”，否则你自己也难以稳定使用。";
    default:
      return "最大风险是目标和执行逐渐漂移，所以每一轮都需要用交付物把判断固定下来。";
  }
}

function buildMockRun(input, options = {}) {
  const focus = inferFocus(input.goal, input.mode);
  const title = inferStoryTitle(input.goal, input.mode);
  const summary = options.warning || createSummaryLine(input.goal, input.mode);
  const agents = normalizeAgents(null, input);
  const cast = buildTeamCast(agents, input);

  const messages = [
    {
      agentId: cast.lead?.id || agents[0]?.id || "lead",
      kind: "decision",
      text: `收到目标。我会先把它压缩成一个可自己使用的 MVP，优先保留 ${focus.primary} 这条主线。`,
    },
    {
      agentId: cast.insight?.id || agents[0]?.id || "lead",
      kind: "analysis",
      text: describeInsightMessage(cast.insight),
    },
    {
      agentId: cast.delivery?.id || agents[0]?.id || "lead",
      kind: "plan",
      text: describeDeliveryMessage(cast.delivery, input),
    },
    {
      agentId: cast.review?.id || agents[0]?.id || "lead",
      kind: "risk",
      text: describeReviewMessage(cast.review),
    },
  ];

  const active = [
    {
      id: "task-scope",
      title: "锁定 MVP 范围与边界",
      owner: cast.lead?.id || agents[0]?.id || "lead",
      summary: "明确首版只交付本地可跑、可插话、可导出的工作台。",
    },
    {
      id: "task-insight",
      title: `${cast.insight?.name || "团队"}补齐关键判断`,
      owner: cast.insight?.id || agents[0]?.id || "lead",
      summary: describeRoleWork(cast.insight, focus, input),
    },
    {
      id: "task-build",
      title: `${cast.delivery?.name || "团队"}推进首版落地`,
      owner: cast.delivery?.id || agents[0]?.id || "lead",
      summary: describeRoleWork(cast.delivery, focus, input),
    },
  ];

  const done = [
    {
      id: "done-board",
      title: `${cast.insight?.name || "团队"}完成首轮判断收口`,
      owner: cast.insight?.id || agents[0]?.id || "lead",
      summary: "已经把第一轮用户、场景或表达层面的关键判断压缩成可执行结论。",
    },
    {
      id: "done-risk",
      title: "完成首轮风险收口",
      owner: cast.review?.id || agents[0]?.id || "lead",
      summary: "确认首版先不碰复杂权限、多人实时协作和高成本能力。",
    },
  ];

  const deliverables = [
    {
      id: "brief",
      title: "执行简报",
      kind: "brief",
      summary: "把目标、范围和产品判断压成一页能执行的说明。",
      content: buildBriefMarkdown(input, focus, options.warning),
    },
    {
      id: "plan",
      title: "任务拆分",
      kind: "plan",
      summary: "按最小上线顺序整理开发任务。",
      content: buildPlanMarkdown(input, focus),
    },
    {
      id: input.mode === "takeover" ? "takeover" : "blueprint",
      title: input.mode === "takeover" ? "接管方案" : "首版交付提纲",
      kind: input.mode === "takeover" ? "takeover" : "spec",
      summary:
        input.mode === "takeover"
          ? "把接管仓库所需的改造步骤和切入点写清楚。"
          : "给出一个适合你自己长期使用的首版结构。",
      content:
        input.mode === "takeover"
          ? buildTakeoverMarkdown(input, focus)
          : buildBlueprintMarkdown(input, focus),
    },
  ];

  return {
    title,
    summary,
    agents,
    core: {
      id: "core-goal",
      title,
      summary: createSummaryLine(input.goal, input.mode),
      tags: defaultTags(input),
    },
    timeline: assembleTimeline({
      agents,
      messages,
      active,
      done,
      deliverables,
    }),
    meta: {
      providerLabel: options.warning ? "Mock (fallback)" : "Mock",
      providerMode: "mock",
    },
  };
}

function buildMockInterrupt(input, options = {}) {
  const focus = inferFocus(input.story?.goal || input.message, input.story?.mode || "run");
  const message = String(input.message || "").trim();
  const messageLower = message.toLowerCase();
  const storyAgents = normalizeAgents(input.story?.agents, input.story || input);
  const cast = buildTeamCast(storyAgents, input.story || input);

  const shiftNote =
    /改|调整|换成|不要|先别|优先|增加|删掉|重做|换成|instead|change/i.test(messageLower)
      ? "收到，这次插话改变了执行方向，我会把新边界写进增量说明。"
      : "收到，这次插话不会重置整个故事板，我只会补充新的判断和下一步。";

  const messages = [
    {
      agentId: cast.lead?.id || storyAgents[0]?.id || "lead",
      kind: "decision",
      text: shiftNote,
    },
    {
      agentId: cast.delivery?.id || storyAgents[0]?.id || "lead",
      kind: "plan",
      text: `我会围绕“${compactText(message)}”重新收敛下一步，让当前交付更接近你实际要用的版本。`,
    },
  ];

  const active = [
    {
      id: `active-${Date.now()}`,
      title: "吸收最新插话并调整执行",
      owner: cast.delivery?.id || storyAgents[0]?.id || "lead",
      summary: describeRoleWork(cast.delivery, focus, input.story || input),
    },
  ];

  const done = [
    {
      id: `done-${Date.now()}`,
      title: "完成范围修正",
      owner: cast.lead?.id || storyAgents[0]?.id || "lead",
      summary: "新插话已经转成一条清晰的执行判断，不再停留在口头指令。",
    },
  ];

  const deliverables = [
    {
      id: `update-${Date.now()}`,
      title: "调整说明",
      kind: "update",
      summary: options.warning || "根据最新插话，对执行边界和优先级进行了修订。",
      content: buildUpdateMarkdown(input, focus, options.warning),
    },
  ];

  return {
    title: input.story?.title || "故事更新",
    summary: options.warning || "团队已根据你的插话调整方案。",
    timeline: assembleTimeline({
      agents: storyAgents,
      messages,
      active,
      done,
      deliverables,
      interrupt: true,
    }),
    meta: {
      providerLabel: options.warning ? "Mock (fallback)" : "Mock",
      providerMode: "mock",
    },
  };
}

function inferStoryTitle(goal, mode) {
  const cleanGoal = compactText(String(goal || ""));
  const lead = cleanGoal.length > 28 ? `${cleanGoal.slice(0, 28)}…` : cleanGoal;
  return mode === "takeover" ? `接管执行 · ${lead}` : `团队运行 · ${lead}`;
}

function createSummaryLine(goal, mode) {
  if (mode === "takeover") {
    return `把仓库接管思路、改造切口和第一轮交付整理成可执行故事板。`;
  }

  return `围绕“${compactText(goal)}”发起一轮本地多 Agent 执行。`;
}

function defaultTags(input) {
  const focus = inferFocus(input.goal, input.mode);
  return [input.mode === "takeover" ? "Takeover" : "Run", focus.primary, focus.secondary];
}

function inferFocus(goal, mode) {
  const text = String(goal || "").toLowerCase();

  if (/网站|官网|landing|页面|界面|ui|设计|首屏/.test(text)) {
    return {
      primary: "产品界面",
      secondary: "转化路径",
      angle: "先把页面结构、卖点顺序和行动路径做清楚",
    };
  }

  if (/仓库|代码|前端|后端|bug|重构|feature|repo|react|next|node/.test(text) || mode === "takeover") {
    return {
      primary: "工程交付",
      secondary: "改造顺序",
      angle: "先把接管边界、模块切口和风险面压平",
    };
  }

  if (/分析|报告|研究|竞品|市场|洞察|调研/.test(text)) {
    return {
      primary: "研究分析",
      secondary: "结论沉淀",
      angle: "先把素材、结论和建议三层拆开",
    };
  }

  if (/自动化|workflow|agent|流程|运营|客服/.test(text)) {
    return {
      primary: "自动化流程",
      secondary: "执行闭环",
      angle: "先让触发、执行和输出闭环跑通",
    };
  }

  return {
    primary: "产品执行",
    secondary: "MVP 收口",
    angle: "先给自己一套可持续使用的工作流，而不是堆功能",
  };
}

function buildBriefMarkdown(input, focus, warning) {
  return `
# 执行简报

## 目标
${compactText(input.goal || "未提供目标")}

## 当前判断
- 主轴：${focus.primary}
- 第二优先级：${focus.secondary}
- 方法：${focus.angle}
- 模式：${input.mode === "takeover" ? "Takeover / 接管" : "Run / 运行"}

## 首版范围
- 输入一个明确目标或接管上下文
- 由多 Agent 在故事板中分段推进
- 能看到对话、进行中事项、已完成事项和交付物
- 支持人类插话修正方向
- 支持导出为 JSON / Markdown

## 暂不处理
- 真正的 GitHub OAuth / App 安装
- 多人实时协作
- 云端权限管理
- 复杂的持久化后端

## 风险
- 如果一开始就追求“完整平台”，很快会牺牲可用性
- 真实 AI 接口可能不稳定，必须保留 Mock 兜底

${warning ? `## 运行备注\n- ${warning}\n` : ""}
`.trim();
}

function buildPlanMarkdown(input, focus) {
  return `
# 任务拆分

1. 搭建本地运行骨架
   - 提供静态页面
   - 提供本地 API 代理
   - 保证零依赖即可启动

2. 建立故事板模型
   - Core：核心目标
   - Chat：Agent 对话
   - Active：正在推进
   - Done：已经完成
   - Deliverables：最终产物

3. 实现运行与接管两种模式
   - Run：围绕新目标直接启动
   - Takeover：补充 repo、branch、上下文与约束

4. 实现人类插话
   - 允许在已有故事中追加指令
   - 自动生成调整说明或新计划

5. 实现两种推理后端
   - Mock：无密钥即可试用
   - OpenAI-compatible：接入真实模型

## 当前重点
- ${focus.primary}
- ${focus.secondary}
`.trim();
}

function buildBlueprintMarkdown(input, focus) {
  return `
# 首版交付提纲

## 页面结构
- 左侧：历史故事和快速切换
- 中间：目标输入、故事板、插话
- 右侧：Agent 面板与交付物详情

## 关键交互
- 启动团队后，时间线逐步把内容推到故事板里
- 交付物可点开查看完整 Markdown
- 用户随时插话，系统生成增量修订

## 为什么这样做
- 对独立开发者来说，最重要的不是“Agent 数量”，而是“当前局面一眼看懂”
- 所以第一版优先清晰度，次优先自动化深度

## 与目标的关系
- 这份提纲围绕 ${focus.primary} 展开
- 通过 ${focus.secondary} 保证它不只是好看，而是能继续推进
`.trim();
}

function buildTakeoverMarkdown(input, focus) {
  return `
# 接管方案

## 接管对象
- 仓库：${compactText(input.repo || "未填写")}
- 分支：${compactText(input.branch || "未填写")}

## 当前上下文
${compactText(input.context || "未提供更多上下文")}

## 接管思路
1. 先确认现有代码能否稳定运行
2. 再识别最小改造切口
3. 只处理一轮能显著改善体验的问题

## 第一轮动作
- 梳理页面或模块边界
- 标记高风险点与依赖点
- 先把关键改造做成一条可落地路径

## 当前判断
- 主轴：${focus.primary}
- 切入：${focus.secondary}
- 原则：不要一开始就全量重写
`.trim();
}

function buildUpdateMarkdown(input, focus, warning) {
  return `
# 调整说明

## 新的插话
${compactText(input.message || "无")}

## 这次调整的影响
- 重新确认了当前优先级
- 接下来会围绕 ${focus.primary} 收紧执行
- 如果已有内容与新要求冲突，以这次插话为准

## 更新后的下一步
1. 重写或补充当前最关键的一项交付
2. 清理与新方向不一致的任务描述
3. 把变化写进故事板，避免信息漂移

${warning ? `## 备注\n- ${warning}\n` : ""}
`.trim();
}

function compactText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}
