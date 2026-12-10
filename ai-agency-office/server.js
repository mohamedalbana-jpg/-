const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  }
}

loadEnv();

const {
  bus,
  loadState,
  runFullWorkWave,
  runDailyBrief,
  runSundayRetro,
  runHrHireCycle,
  setAutoPilot,
  getAutoPilot,
  getWhatsAppConfig,
  saveWhatsAppConfig,
  detectTelegramChatId,
  sendTestNotifications,
  getIsRunning,
  advanceEmployeeLearning,
  getPendingApproval,
  approvePendingReel
} = require('./engine/orchestrator');
const { getActiveProvider } = require('./engine/llm-client');
const salesOps = require('./engine/sales-ops');
const githubDeveloper = require('./engine/github-developer');
const realTools = require('./engine/real-tools');
const youtubeChannel = require('./engine/youtube-channel');

const PORT = Number(process.env.PORT) || 3456;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DELIVERABLES_DIR = path.join(__dirname, 'workspace', 'deliverables');
const BRIEFINGS_DIR = path.join(__dirname, 'workspace', 'briefings');
const SKILLS_PATH = path.join(__dirname, 'data', 'skills-registry.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4'
};

const sseClients = new Set();
bus.on('agency-event', (event) => {
  for (const res of sseClients) {
    try { res.write(`data: ${JSON.stringify(event)}\n\n`); }
    catch { sseClients.delete(res); }
  }
});

function readJsonSafe(filePath, fallback) {
  try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); }
  catch { return fallback; }
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((file) => /\.(md|txt|ps1|html|mp3|mp4)$/i.test(file))
    .sort((a, b) => b.localeCompare(a))
    .map((file) => {
      const content = fs.readFileSync(path.join(dir, file), 'utf8');
      return { file, preview: content.slice(0, 180), content };
    });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64_000) req.destroy();
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { resolve({}); }
    });
  });
}

function isAuthorized(req) {
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(req.headers.authorization || '');
  if (!match) return false;
  const provided = Buffer.from(match[1], 'base64');
  const expected = Buffer.from(`${process.env.OFFICE_USERNAME || 'admin'}:${process.env.OFFICE_PASSWORD}`);
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

function sendUnauthorized(res) {
  res.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="AI Agency Office", charset="UTF-8"',
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8'
  });
  res.end('Authentication required');
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = parsed.pathname;

  if (process.env.NODE_ENV === 'production') {
    if (!process.env.OFFICE_PASSWORD) {
      return sendJson(res, 503, { ok: false, message: 'Set OFFICE_PASSWORD before production use.' });
    }
    if (String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() !== 'https') {
      res.writeHead(426, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('HTTPS is required');
    }
  }
  if (process.env.OFFICE_PASSWORD && !isAuthorized(req)) return sendUnauthorized(res);

  if (pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    res.write(`data: ${JSON.stringify({
      type: 'state_sync',
      state: loadState(),
      provider: getActiveProvider(),
      isRunning: getIsRunning(),
      autoPilotEnabled: getAutoPilot()
    })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (pathname === '/api/state' && req.method === 'GET') {
    let githubTasks = [];
    try { githubTasks = githubDeveloper.listDevelopmentTasks(); } catch {}
    return sendJson(res, 200, {
      state: loadState(),
      provider: getActiveProvider(),
      isRunning: getIsRunning(),
      autoPilotEnabled: getAutoPilot(),
      whatsappConfig: getWhatsAppConfig(),
      skills: readJsonSafe(SKILLS_PATH, { skills: [] }).skills,
      deliverables: listFiles(DELIVERABLES_DIR),
      briefings: listFiles(BRIEFINGS_DIR),
      pendingApproval: getPendingApproval(),
      leads: salesOps.loadLeads(),
      githubTasks
    });
  }

  if (pathname === '/api/github/tasks' && req.method === 'GET') {
    try {
      return sendJson(res, 200, { ok: true, tasks: githubDeveloper.listDevelopmentTasks() });
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }
  if (pathname === '/api/github/tasks' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const task = githubDeveloper.createDevelopmentTask(body.title || 'مهمة تطوير للمشروع', body.prompt || '');
      return sendJson(res, 201, { ok: true, task });
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }

  if (pathname === '/api/youtube/import' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const verification = await realTools.verifyOwnedYouTubeVideo(body.url);
      if (!verification.ok) return sendJson(res, 403, verification);
      const source = realTools.importOwnedYouTubeVideo(body.url);
      if (!source.created) return sendJson(res, 422, source);
      const reel = realTools.createVerticalReel(source.fullPath, body.title || verification.title);
      return sendJson(res, reel.created ? 200 : 422, {
        ok: reel.created,
        source,
        reel,
        verification
      });
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }
  if (pathname === '/api/youtube/upload' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const filePath = path.resolve(DELIVERABLES_DIR, path.basename(body.fileName || ''));
      const result = await youtubeChannel.uploadPrivateVideo(filePath, body);
      return sendJson(res, 200, result);
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }

  if (pathname === '/api/leads' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, leads: salesOps.loadLeads() });
  }
  if (pathname === '/api/leads' && req.method === 'POST') {
    try {
      const lead = salesOps.addLead(await readJsonBody(req));
      return sendJson(res, 201, { ok: true, lead });
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }
  const outreachMatch = pathname.match(/^\/api\/leads\/([^/]+)\/outreach$/);
  if (outreachMatch && req.method === 'POST') {
    try {
      const lead = await salesOps.generateOutreach(outreachMatch[1]);
      return sendJson(res, 200, { ok: true, lead });
    } catch (error) {
      return sendJson(res, 404, { ok: false, message: error.message });
    }
  }
  const statusMatch = pathname.match(/^\/api\/leads\/([^/]+)\/status$/);
  if (statusMatch && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const lead = salesOps.updateLeadStatus(statusMatch[1], body.status);
      return sendJson(res, 200, { ok: true, lead });
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }
  const proposalMatch = pathname.match(/^\/api\/leads\/([^/]+)\/proposal$/);
  if (proposalMatch && req.method === 'POST') {
    try {
      const lead = salesOps.createProposal(proposalMatch[1], await readJsonBody(req));
      return sendJson(res, 200, { ok: true, lead });
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }
  const paymentMatch = pathname.match(/^\/api\/leads\/([^/]+)\/payment$/);
  if (paymentMatch && req.method === 'POST') {
    try {
      const lead = salesOps.updatePayment(paymentMatch[1], await readJsonBody(req));
      return sendJson(res, 200, { ok: true, lead });
    } catch (error) {
      return sendJson(res, 400, { ok: false, message: error.message });
    }
  }

  if (pathname === '/api/wave' && req.method === 'POST') {
    if (getIsRunning()) return sendJson(res, 409, { ok: false, message: 'الموجة قيد التشغيل' });
    runFullWorkWave({ fastMode: false }).catch((error) => console.error(error));
    return sendJson(res, 202, { ok: true, message: 'تم بدء موجة العمل' });
  }
  if (pathname === '/api/daily-brief' && req.method === 'POST') {
    return sendJson(res, 200, { ok: true, brief: await runDailyBrief() });
  }
  if (pathname === '/api/sunday-retro' && req.method === 'POST') {
    return sendJson(res, 200, { ok: true, report: await runSundayRetro() });
  }
  if (pathname === '/api/hr/hire' && req.method === 'POST') {
    return sendJson(res, 200, { ok: true, ...(await runHrHireCycle()) });
  }
  if (pathname === '/api/reels/approve' && req.method === 'POST') {
    const result = approvePendingReel();
    return sendJson(res, result.ok ? 200 : 409, result);
  }
  if (pathname === '/api/autopilot' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const enabled = setAutoPilot(body.enabled !== undefined ? body.enabled : !getAutoPilot());
    if (enabled) {
      runFullWorkWave({ fastMode: false }).catch((error) => console.error(error));
      Promise.resolve()
        .then(() => githubDeveloper.createDevelopmentTask(
          `تطوير تلقائي لمكتب الوكالة - ${new Date().toISOString().slice(0, 10)}`,
          'راجع التسليمات الحالية، وحسّن واجهة التشغيل أو وحدة الإنتاج أو مسار المبيعات بترتيب يخدم شركة حقيقية. أنشئ Pull Request فقط ولا تعدل main مباشرة.'
        ))
        .catch((error) => console.error(error.message));
    }
    return sendJson(res, 200, { ok: true, autoPilotEnabled: enabled });
  }
  if (pathname === '/api/settings/whatsapp' && req.method === 'GET') {
    return sendJson(res, 200, getWhatsAppConfig());
  }
  if (pathname === '/api/settings/whatsapp' && req.method === 'POST') {
    const updated = saveWhatsAppConfig(await readJsonBody(req));
    return sendJson(res, 200, { ok: true, whatsappConfig: updated });
  }
  if (pathname === '/api/test-notifications' && req.method === 'POST') {
    return sendJson(res, 200, { ok: true, results: await sendTestNotifications() });
  }
  if (pathname === '/api/telegram/detect-chat-id' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const out = await detectTelegramChatId(body.botToken);
    return sendJson(res, out.ok ? 200 : 400, out);
  }

  const requestPath = pathname === '/' ? '/index.html' : pathname;
  const relativePath = requestPath.replace(/^[/\\]+/, '');
  const filePath = path.resolve(PUBLIC_DIR, relativePath);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not Found');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

let lastTriggeredDate = '';
let lastAutopilotDate = '';
let lastAutopilotCycle = 0;
setInterval(() => {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  if (getAutoPilot() && lastAutopilotDate !== dateKey && now.getHours() >= 8 && !getIsRunning()) {
    lastAutopilotDate = dateKey;
    runFullWorkWave({ fastMode: false })
      .then(() => runDailyBrief())
      .then(() => githubDeveloper.createDevelopmentTask(
        `مهمة تطوير يومية تلقائية - ${dateKey}`,
        'راجع ملخص السوق والتسليمات الجديدة، وابدأ إصلاحاً أو تحسيناً واضحاً داخل مستودع العمل مع اختبارات وPull Request.'
      ))
      .catch(console.error);
  }
  if (now.getHours() === 8 && now.getMinutes() === 0 && lastTriggeredDate !== dateKey) {
    lastTriggeredDate = dateKey;
    runFullWorkWave({ fastMode: false })
      .then(() => runDailyBrief())
      .then(() => { if (now.getDay() === 0) return runSundayRetro(); })
      .catch(console.error);
  }
}, 45_000);

setInterval(() => {
  const state = advanceEmployeeLearning();
  bus.emit('agency-event', {
    type: 'learning_tick',
    title: 'أكمل جميع الأقسام دقيقة تدريب مهاري',
    employeeCount: state.employees.length,
    time: new Date().toISOString()
  });
}, 60_000);

setInterval(() => {
  if (!getAutoPilot() || getIsRunning()) return;
  const now = Date.now();
  if (now - lastAutopilotCycle < 5 * 60_000) return;
  lastAutopilotCycle = now;
  runFullWorkWave({ fastMode: false }).catch(console.error);
}, 60_000);

const onListening = () => {
  console.log(`AI Agency Office is live at http://localhost:${PORT}`);
  console.log(`Provider: ${getActiveProvider().name}`);
};

if (process.env.NODE_ENV === 'production') server.listen(PORT, '127.0.0.1', onListening);
else server.listen(PORT, onListening);
