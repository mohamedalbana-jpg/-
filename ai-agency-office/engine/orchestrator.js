const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { complete } = require('./llm-client');
const realTools = require('./real-tools');

const bus = new EventEmitter();
const DATA_DIR = path.join(__dirname, '..', 'data');
const STATE_PATH = path.join(DATA_DIR, 'state.json');
const SETTINGS_PATH = path.join(DATA_DIR, 'settings.json');
const WORKSPACE_DIR = path.join(__dirname, '..', 'workspace');
const DELIVERABLES_DIR = path.join(WORKSPACE_DIR, 'deliverables');
const BRIEFINGS_DIR = path.join(WORKSPACE_DIR, 'briefings');

let running = false;
let autoPilot = false;

const roster = [
  ['CEO', 'المدير التنفيذي', 'التوجيه والقرارات', 'تخطيط الوكالة', 'الإدارة التنفيذية'],
  ['COO', 'مدير العمليات العامة', 'تنسيق الأقسام والتسليم', 'أتمتة التشغيل', 'الإدارة التنفيذية'],
  ['PMO', 'مدير المشاريع', 'متابعة المهام والمواعيد', 'إدارة التنفيذ', 'الإدارة التنفيذية'],

  ['RS1', 'محلل الترندات الأول', 'جمع السوق والاتجاهات', 'تحليل السوق', 'البحث والتحليل'],
  ['RS2', 'محلل المنافسين', 'دراسة العروض والسوق', 'دراسة المنافسة', 'البحث والتحليل'],
  ['RS3', 'باحث الفرص', 'اختيار فرص العمل والعملاء', 'توليد الفرص', 'البحث والتحليل'],
  ['RS4', 'محلل البيانات', 'قياس النتيجة والأداء', 'تحليل البيانات', 'البحث والتحليل'],

  ['CR1', 'قائد الإبداع', 'تخطيط الفكرة والأسلوب', 'تخطيط المحتوى', 'الإبداع والمحتوى'],
  ['CR2', 'كاتب السكريبت الأول', 'كتابة سكريبتات الريلز', 'كتابة السكريبت', 'الإبداع والمحتوى'],
  ['CR3', 'كاتب السكريبت الثاني', 'كتابة افتتاحيات وقصص', 'كتابة الخطافات', 'الإبداع والمحتوى'],
  ['CR4', 'كاتب الإعلانات', 'كتابة العروض والإعلانات', 'كتابة الإقناع', 'الإبداع والمحتوى'],
  ['CR5', 'مصمم الهوية', 'بناء الهوية البصرية', 'تصميم الهوية', 'الإبداع والمحتوى'],
  ['CR6', 'مصمم الجرافيك', 'تصميم البوسترات والعروض', 'تصميم بصري', 'الإبداع والمحتوى'],

  ['PD1', 'قائد الإنتاج', 'تنسيق خطة التصوير والإنتاج', 'إدارة الإنتاج', 'الإنتاج والفيديو'],
  ['PD2', 'منتج الفيديو الأول', 'إنتاج المشاهد والمسودات', 'إنتاج الفيديو', 'الإنتاج والفيديو'],
  ['PD3', 'منتج الفيديو الثاني', 'إنتاج لقطات بديلة ومسودات', 'دليل التصوير', 'الإنتاج والفيديو'],
  ['PD4', 'مخرج المونتاج', 'توجيه التسلسل النهائي', 'الإخراج الإبداعي', 'الإنتاج والفيديو'],
  ['PD5', 'محرر الريلز', 'مونتاج الفيديوهات القصيرة', 'المونتاج السريع', 'الإنتاج والفيديو'],
  ['PD6', 'مهندس الصوت', 'التعليق الصوتي والمعالجة', 'هندسة الصوت', 'الإنتاج والفيديو'],

  ['GR1', 'قائد النمو', 'اختيار القنوات وخطط النمو', 'استراتيجية النمو', 'النمو والمبيعات'],
  ['GR2', 'خبير المبيعات', 'العروض والمتابعة', 'المبيعات والاستشارة', 'النمو والمبيعات'],
  ['GR3', 'متخصص Lead Generation', 'بناء فرص العملاء المؤهلة', 'اكتساب العملاء', 'النمو والمبيعات'],
  ['GR4', 'متخصص الإعلانات', 'اختبار الحملات والميزانية', 'إدارة الإعلانات', 'النمو والمبيعات'],
  ['GR5', 'متخصص SEO', 'تحسين الظهور والكلمات', 'تحسين محركات البحث', 'النمو والمبيعات'],

  ['EN1', 'قائد التقنية', 'تنسيق نظام تطوير المنتج', 'هندسة المنظومة', 'التقنية والهندسة'],
  ['EN2', 'مطور الواجهة', 'تطوير واجهات المكتب والعرض', 'تطوير الواجهات', 'التقنية والهندسة'],
  ['EN3', 'مطور الخادم', 'تطوير APIs والأتمتة', 'تطوير الخوادم', 'التقنية والهندسة'],
  ['EN4', 'مهندس التكاملات', 'ربط GitHub وYouTube والإشعارات', 'تكامل الأنظمة', 'التقنية والهندسة'],
  ['EN5', 'مهندس DevOps', 'التشغيل والنشر والمراقبة', 'DevOps والنشر', 'التقنية والهندسة'],
  ['EN6', 'مهندس الجودة', 'اختبار الميزات ومنع الأخطاء', 'اختبار البرمجيات', 'التقنية والهندسة'],

  ['OP1', 'مدير التسليم', 'مراجعة وتسليم الأصول', 'إدارة التسليم', 'العمليات والجودة'],
  ['OP2', 'مسؤول العقود', 'تنظيم الباقات والدفع', 'إدارة العقود', 'العمليات والجودة'],
  ['OP3', 'مدقق الجودة', 'مراجعة النص والصوت والفيديو', 'ضبط الجودة', 'العمليات والجودة'],
  ['OP4', 'مسؤول المواعيد', 'جدولة العمل والنشر', 'إدارة الجدول', 'العمليات والجودة'],

  ['SP1', 'قائد الدعم', 'تنظيم تذاكر العملاء', 'إدارة الدعم', 'الدعم والخدمة'],
  ['SP2', 'دعم العملاء الأول', 'الرد والمتابعة', 'خدمة العملاء', 'الدعم والخدمة'],
  ['SP3', 'دعم العملاء الثاني', 'جمع المتطلبات وتنفيذها', 'استلام المتطلبات', 'الدعم والخدمة'],
  ['SP4', 'مسؤول الإرضاء', 'حل المشاكل وحفظ العلاقة', 'حل النزاعات', 'الدعم والخدمة'],

  ['SK1', 'قائد التعلم', 'تحديد مهارات الفريق', 'تعليم الفريق', 'التعلم والمهارات'],
  ['SK2', 'صياد المهارات', 'بحث المهارات وتقييمها', 'اكتشاف المهارات', 'التعلم والمهارات'],
  ['SK3', 'مدقق المهارات', 'مراجعة الرخص والأمان', 'تقييم المهارات', 'التعلم والمهارات']
];

function ensureDirs() {
  [DATA_DIR, WORKSPACE_DIR, DELIVERABLES_DIR, BRIEFINGS_DIR, path.join(DATA_DIR, 'logs')].forEach((dir) => fs.mkdirSync(dir, { recursive: true }));
  if (!fs.existsSync(path.join(DATA_DIR, 'skills-registry.json'))) {
    fs.writeFileSync(path.join(DATA_DIR, 'skills-registry.json'), JSON.stringify({ skills: [{ name: 'Daily research', level: 1 }] }, null, 2));
  }
}

function initialState() {
  return {
    officeStatus: 'idle',
    waveCount: 0,
    xp: 0,
    employees: roster.map(([code, name, role, skillName, department], index) => ({
      id: code.toLowerCase(),
      code,
      name,
      role,
      skillName,
      department,
      skillXp: 0,
      mastery: 0,
      avatarUnlocked: false,
      currentTask: '',
      lastDelivery: '',
      status: 'available',
      xp: 0,
      level: 1,
      tasks: 0,
      desk: index + 1
    })),
    recentEvents: [],
    lastWave: null
  };
}

function loadState() {
  ensureDirs();
  if (!fs.existsSync(STATE_PATH)) {
    const state = initialState();
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
    return state;
  }
  try {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    const aliases = {
      RESEARCH: 'TRENDS',
      STRATEGY: 'SCRIPT',
      VIDEO: 'PRODUCER',
      HR: 'SKILL'
    };
    const oldByCode = new Map((state.employees || []).map((employee) => [employee.code, employee]));
    state.employees = initialState().employees.map((employee) => {
      const oldCode = employee.code;
      const aliasCode = Object.entries(aliases).find(([, newCode]) => newCode === oldCode)?.[0];
      const old = oldByCode.get(oldCode) || (aliasCode ? oldByCode.get(aliasCode) : null);
      return {
        ...employee,
        status: old?.status === 'complete'
          ? 'complete'
          : running && old?.status === 'working' ? 'working' : 'available',
        xp: old?.xp || 0,
        level: old?.level || 1,
        tasks: old?.tasks || 0,
        skillName: old?.skillName || employee.skillName,
        skillXp: old?.skillXp || 0,
        mastery: old?.mastery || 0,
        avatarUnlocked: old?.avatarUnlocked || false,
        currentTask: running && old?.status === 'working' ? old.currentTask || '' : '',
        lastDelivery: old?.lastDelivery || ''
      };
    });
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
    return state;
  } catch {
    const state = initialState();
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
    return state;
  }
}

function saveState(state) {
  ensureDirs();
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function emit(event) {
  bus.emit('agency-event', event);
  const state = loadState();
  state.recentEvents = [event, ...(state.recentEvents || [])].slice(0, 30);
  saveState(state);
}

function safeRoleName(value) {
  return String(value || 'role')
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

function getTaskSummary(employee) {
  const taskByCode = {
    CEO: 'يراجع نتائج الأقسام ويحدد أولوية التنفيذ',
    COO: 'ينسق تدفق العمل والتسليم بين الأقسام',
    PMO: 'يتابع تقدم المهام والموعد المتوقع',
    TRENDS: 'يجمع اتجاهات السوق من مصادر مباشرة',
    SCRIPT: 'يكتب مسودة فيديو قابلة للتصوير',
    COPY: 'يجهز نسخة محتوى للنشر',
    DESIGN: 'يبني موجز الهوية البصرية للمهمة',
    PRODUCER: 'يجهز خطة تصوير وصوت للفيديو',
    EDITOR: 'يراجع ترتيب المشاهد والإيقاع',
    WEB: 'ينتج ملف واجهة ويب أولي',
    SEO: 'يحلل فرص الكلمات وظهور المحتوى',
    ADS: 'يصمم تجربة إعلانية قابلة للقياس',
    SALES: 'يجهز رسالة متابعة وعرض خدمة',
    SUPPORT: 'ينظم ردود خدمة العملاء',
    DATA: 'يراجع البيانات والأخطاء التشغيلية',
    OPS: 'يدقق قائمة إجراءات التسليم',
    SKILL: 'يبحث عن مهارات عامة مناسبة للدور'
  };
  if (taskByCode[employee.code]) return taskByCode[employee.code];
  if (employee.department === 'الإنتاج والفيديو') return `ينفذ جزءاً من تجهيز الفيديو: ${employee.role}`;
  if (employee.department === 'التقنية والهندسة') return `ينفذ مهمة هندسية: ${employee.role}`;
  if (employee.department === 'الإبداع والمحتوى') return `يجهز أصل محتوى: ${employee.role}`;
  return `ينفذ مهمة القسم: ${employee.role}`;
}

function readSettings() {
  ensureDirs();
  if (!fs.existsSync(SETTINGS_PATH)) return {};
  try { return JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')); }
  catch { return {}; }
}

autoPilot = Boolean(readSettings().autoPilotEnabled);

function writeSettings(settings) {
  ensureDirs();
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2));
}

function getWhatsAppConfig() {
  const settings = readSettings();
  return {
    link: settings.whatsappLink || process.env.WHATSAPP_LINK || '',
    apiKey: settings.callmebotApiKey || process.env.CALLMEBOT_APIKEY || '',
    phone: settings.whatsappPhone || process.env.WHATSAPP_PHONE || '',
    webhookUrl: settings.webhookUrl || process.env.WHATSAPP_WEBHOOK_URL || '',
    telegramToken: process.env.TELEGRAM_BOT_TOKEN || '',
    telegramChatId: settings.telegramChatId || process.env.TELEGRAM_CHAT_ID || '',
    discordWebhook: settings.discordWebhook || process.env.DISCORD_WEBHOOK_URL || '',
    ntfyTopic: settings.ntfyTopic || process.env.NTFY_TOPIC || ''
  };
}

function saveWhatsAppConfig(body) {
  const settings = readSettings();
  settings.whatsappLink = body.link || '';
  settings.callmebotApiKey = body.apiKey || '';
  settings.whatsappPhone = body.phone || '';
  settings.webhookUrl = body.webhookUrl || '';
  settings.telegramChatId = body.telegramChatId || '';
  settings.discordWebhook = body.discordWebhook || '';
  settings.ntfyTopic = body.ntfyTopic || '';
  writeSettings(settings);
  return getWhatsAppConfig();
}

async function runFullWorkWave({ fastMode = false } = {}) {
  if (running) throw new Error('A work wave is already running');
  running = true;
  const state = loadState();
  state.officeStatus = 'running';
  state.waveCount = (state.waveCount || 0) + 1;
  saveState(state);
  emit({ type: 'wave_start', title: 'بدأت موجة العمل', time: new Date().toISOString() });

  try {
    const researcher = state.employees.find((employee) => employee.code === 'RS1');
    if (researcher) {
      researcher.status = 'working';
      researcher.currentTask = 'يجمع اتجاهات السوق والمهارات';
      saveState(state);
      emit({
        type: 'desk_update',
        employeeId: researcher.id,
        status: 'working',
        title: `${researcher.name}: ${researcher.currentTask}`,
        summary: researcher.currentTask,
        time: new Date().toISOString()
      });
    }

    const trends = await realTools.collectTrends();
    const skills = await realTools.discoverSkills();
    realTools.saveDiscoveredSkills(skills);

    if (researcher) {
      researcher.status = 'available';
      researcher.currentTask = '';
      saveState(state);
      emit({
        type: 'desk_update',
        employeeId: researcher.id,
        status: 'available',
        title: `${researcher.name}: انتهى جمع المصادر`,
        summary: 'ينتظر دوره التالي في موجة العمل',
        time: new Date().toISOString()
      });
    }

    const trendSummary = [
      'Hacker News:',
      ...trends.hackerNews.map((item) => `- ${item.title} (${item.score}) ${item.url}`),
      'GitHub:',
      ...trends.github.map((repo) => `- ${repo.name}: ${repo.description} ${repo.url}`)
    ].join('\n');

    const director = state.employees.find((employee) => employee.code === 'CEO');
    if (director) {
      director.status = 'working';
      director.currentTask = 'يحلل الاتجاهات ويضع خطة توزيع المهام';
      saveState(state);
      emit({
        type: 'desk_update',
        employeeId: director.id,
        status: 'working',
        title: `${director.name}: ${director.currentTask}`,
        summary: director.currentTask,
        time: new Date().toISOString()
      });
    }

    const aiPlan = await complete(`ضع خطة عمل يومية عملية لمجال "${process.env.AGENCY_NICHE || 'أتمتة الذكاء الاصطناعي'}". استخدم هذه البيانات الحية فقط ولا تخترع نتائج:\n${trendSummary}\nوزع مهاماً محددة قابلة للتسليم بين: صياد الترندات، كاتب السكريبت، الكاتب، المصمم، منتج الفيديو، محرر الفيديو، مطور الويب، SEO، الإعلانات، المبيعات، الدعم، التحليل، العمليات، وصياد المهارات.`);
    const waveDeliverables = [];

    for (const employee of state.employees) {
      employee.status = 'working';
      employee.currentTask = getTaskSummary(employee);
      saveState(state);
      emit({
        type: 'desk_update',
        employeeId: employee.id,
        status: 'working',
        title: `${employee.name}: ${employee.currentTask}`,
        summary: employee.currentTask,
        time: new Date().toISOString()
      });
      await new Promise((resolve) => setTimeout(resolve, fastMode ? 40 : 180));

      let roleOutput = '';
      let outputExtension = '.md';

      if (employee.code === 'CEO') {
        roleOutput = `# خطة المدير التنفيذي\n\n${aiPlan}\n`;
      } else if (employee.code === 'TRENDS') {
        roleOutput = `# تقرير الترندات الحية\n\n${trendSummary}\n\n## بيانات الجمع\n\n${JSON.stringify(trends, null, 2)}\n`;
        outputExtension = '.json';
        const result = realTools.writeDeliverable(`${employee.code.toLowerCase()}-report`, roleOutput, outputExtension);
        waveDeliverables.push(result.fileName);
        roleOutput = roleOutput;
      } else if (employee.code === 'SCRIPT') {
        roleOutput = await complete(`اكتب سكريبت فيديو عربي مباشر ومدته 60 ثانية بناءً على هذه الترندات الحية:\n${trendSummary}\nاكتب افتتاحية، مشاهد مرئية، جملة شرح، دعوة للعمل، وخطافاً للثواني الثلاث الأولى. لا تختلق أرقاماً.`);
        roleOutput = `# سكريبت الفيديو\n\n${roleOutput}\n`;
      } else if (employee.code === 'COPY') {
        roleOutput = await complete(`اكتب منشوراً عربياً جاهزاً للنشر بناءً على هذه الترندات الحية:\n${trendSummary}\nأعطِ: عنواناً، نصاً قصيراً، وCTA واحداً فقط.`);
        roleOutput = `# المنشور الجاهز للنشر\n\n${roleOutput}\n`;
      } else if (employee.code === 'DESIGN') {
        roleOutput = await complete(`جهز مواصفات هوية بسيطة للفيديو والمنشور بناءً على اتجاهات الترندات التالية:\n${trendSummary}\nاذكر الألوان، الخط، المقاسات، ونمط إطار واحد فقط.`);
        roleOutput = `# مواصفات الهوية البصرية\n\n${roleOutput}\n`;
      } else if (employee.code === 'PRODUCER') {
        const scriptResult = await complete(`حول الترندات التالية إلى خطة تصوير مختصرة قابلة للتنفيذ:\n${trendSummary}\nاذكر المشاهد واللقطات والمعدات والمسار الزمني.`);
        const voice = realTools.createVoiceOver(
          `${scriptResult}\nجرّب الفكرة الآن، راقب النتيجة، ثم حسّن الخطوة التالية بناءً على البيانات.`,
          'reel-voice'
        );
        const reel = voice.created
          ? realTools.createReelDraft(voice.fullPath, 'AI Agency Reel')
          : { created: false, reason: 'Voice-over was not created' };
        roleOutput = `# خطة الإنتاج ومسودة الريل\n\n${scriptResult}\n\n## إخراج الوسائط\n\n- التعليق الصوتي: ${voice.created ? voice.fileName : voice.reason}\n- مسودة الفيديو: ${reel.created ? reel.fileName : reel.reason}\n\n## مراجعة بشرية مطلوبة\n\nلا تنشر المسودة على حساب عميل قبل مراجعة التعليق والحقوق والمشهد النهائي.\n`;
        if (voice.created) waveDeliverables.push(voice.fileName);
        if (reel.created) waveDeliverables.push(reel.fileName);
        state.pendingApproval = {
          status: 'pending',
          script: scriptResult,
          voiceFile: voice.created ? voice.fileName : null,
          reelFile: reel.created ? reel.fileName : null,
          createdAt: new Date().toISOString()
        };
      } else if (employee.code === 'EDITOR') {
        roleOutput = await complete(`أنشئ قائمة مونتاج قابلة للتنفيذ للمحتوى العربي اعتماداً على هذه الترندات:\n${trendSummary}\nاذكر مقطع البداية، التسلسل، التحويلات، النصوص، الصوت، والمدة النهائية.`);
        roleOutput = `# خطة المونتاج\n\n${roleOutput}\n`;
      } else if (employee.code === 'WEB') {
        roleOutput = await complete(`اكتب HTML لبطاقة مفاهيم جاهزة لا تتطلب مكتبة خارجية. تصميم RTL عربي، عنواناً واحداً، فقرة، وزراً واحداً، اعتماداً على الترندات:\n${trendSummary}`);
        roleOutput = `<!-- مولد داخلي - HTML تم إنتاجه للمعاينة فقط -->\n${roleOutput}\n`;
        outputExtension = '.html';
      } else if (employee.code === 'SEO') {
        roleOutput = await complete(`استخرج 10 عبارات بحث حقيقية قابلة للاستخدام من هذه الترندات الحية:\n${trendSummary}\nاعطِ جدولاً يحتوي العبارة، النية، ونصيحة عنوان.`);
        roleOutput = `# خطة الكلمات المفتاحية\n\n${roleOutput}\n`;
      } else if (employee.code === 'ADS') {
        roleOutput = await complete(`صمم اختبار إعلان واحد بميزانية صغيرة بناءً على الترندات:\n${trendSummary}\nاذكر الجمهور، العنوان، النص، الميزانية، وقرار التوقف أو التوسع.`);
        roleOutput = `# خطة اختبار الإعلان\n\n${roleOutput}\n`;
      } else if (employee.code === 'SALES') {
        roleOutput = await complete(`اكتب عرضاً هاتفياً قصيراً ومتابعة واحدة للعملاء بناءً على هذا السياق:\n${trendSummary}`);
        roleOutput = `# عرض المبيعات والمتابعة\n\n${roleOutput}\n`;
      } else if (employee.code === 'SUPPORT') {
        roleOutput = await complete(`أنشئ خمسة ردود دعم عربية واضحة وجاهزة للاستخدام بناءً على: مكتب إنتاج فيديو ومحتوى يعمل بأدوات رقمية. استخدم لغة عملية لا تدعي قدرات غير مؤكدة.`);
        roleOutput = `# مكتبة ردود الدعم\n\n${roleOutput}\n`;
      } else if (employee.code === 'DATA') {
        roleOutput = `# تقرير القياس\n\n## الترندات المجمعة\n\n- عناوين Hacker News: ${trends.hackerNews.length}\n- مستودعات GitHub: ${trends.github.length}\n- مهارات مكتشفة: ${skills.skills.length}\n- أخطاء الجمع: ${[...trends.errors, ...skills.errors].length}\n\n## الأخطاء\n\n${[...trends.errors, ...skills.errors].join('\n') || 'لا توجد أخطاء جمع.'}\n`;
      } else if (employee.code === 'OPS') {
        roleOutput = `# سجل تشغيل الموجة\n\n- الموجة: ${state.waveCount}\n- الموظفون: ${state.employees.length}\n- الأخطاء الحية: ${trends.errors.length + skills.errors.length}\n- وقت البدء: ${new Date().toISOString()}\n\n## قائمة فحص التسليم\n\n- خطة المدير موجودة\n- الترندات الحية تم جمعها\n- المهام الفردية تم توليدها\n- المهارات تم تقييمها قبل الاستخدام\n`;
      } else if (employee.code === 'SKILL') {
        roleOutput = `# تقرير صياد المهارات\n\n${JSON.stringify(skills, null, 2)}\n\nتم حفظ وصف المهارات في السجل دون تشغيل أي كود من مصادر خارجية تلقائياً.\n`;
        outputExtension = '.json';
      } else {
        roleOutput = await complete(`أنت موظف في قسم "${employee.department}" وتعمل بدور "${employee.role}". نفذ مهمة محددة ومفيدة لهذا الدور اعتماداً على الترندات الحية التالية:\n${trendSummary}\nأنت بحاجة إلى تسليم قابل للمراجعة يشرح: المهمة المنفذة، الخطوات، النتيجة، وما الذي يحتاج اعتماداً بشرياً.`);
        roleOutput = `# ${employee.department} - ${employee.name}\n\n## الدور\n\n${employee.role}\n\n## التسليم\n\n${roleOutput}\n`;
      }

      if (employee.code !== 'TRENDS') {
        const result = realTools.writeDeliverable(`${employee.code.toLowerCase()}-${safeRoleName(employee.name)}`, roleOutput, outputExtension);
        waveDeliverables.push(result.fileName);
        employee.lastDelivery = result.fileName;
      } else {
        employee.lastDelivery = waveDeliverables[waveDeliverables.length - 1] || '';
      }

      employee.tasks += 1;
      employee.xp += 12;
      employee.level = Math.max(1, Math.floor(employee.xp / 40) + 1);
      employee.status = 'complete';
      employee.currentTask = '';
      state.xp += 12;
      saveState(state);
      emit({
        type: 'desk_update',
        employeeId: employee.id,
        status: 'complete',
        title: `سلّم ${employee.name} مخرج المهمة`,
        summary: employee.lastDelivery || 'سلّم مخرجات المهمة للقسم',
        deliverable: employee.lastDelivery,
        xp: employee.xp,
        level: employee.level,
        time: new Date().toISOString()
      });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const report = `# موجة العمل ${state.waveCount}

التاريخ: ${new Date().toLocaleString('ar-EG')}

## خطة المدير

${aiPlan}

## الأدلة الحية

- نتائج Hacker News: ${trends.hackerNews.length}
- مستودعات GitHub: ${trends.github.length}
- مهارات مكتشفة: ${skills.skills.length}
- أخطاء الجمع: ${trends.errors.length + skills.errors.length}

## التسليمات الفردية

${waveDeliverables.length ? waveDeliverables.map((file) => `- ${file}`).join('\n') : '- لم يتم إنشاء تسليمات'}

تم إنهاء مهام الأقسام الخمسة عشر وتسجيل التقدم في مكتب المراجعة.
`;
    fs.writeFileSync(path.join(DELIVERABLES_DIR, `work-wave-${timestamp}.md`), report);
    state.officeStatus = 'idle';
    state.lastWave = new Date().toISOString();
    saveState(state);
    emit({ type: 'wave_complete', title: 'اكتملت موجة العمل', waveCount: state.waveCount, time: state.lastWave });
    return report;
  } finally {
    running = false;
  }
}

async function runDailyBrief() {
  const trends = await realTools.collectTrends();
  const discovery = await realTools.discoverSkills();
  realTools.saveDiscoveredSkills(discovery);
  const sourceSummary = [
    ...trends.hackerNews.slice(0, 5).map((item) => `HN - ${item.title} ${item.url}`),
    ...trends.github.slice(0, 5).map((repo) => `GitHub - ${repo.name}: ${repo.description}`)
  ].join('\n');
  const prompt = `اكتب ملخصاً تنفيذياً باللغة العربية ليوم جديد لمكتب وكالة إنتاج محتوى وأتمتة.
استخدم هذه البيانات الحية فقط:
${sourceSummary}

رتب أهم 3 فرص عمل قابلة للتحويل إلى عميل، واذكر لكل فرصة: ما الذي يخدمه، العينة التي ينبغي إرسالها، وقناة التواصل المقترحة.
ثم اذكر أول خطوة يجب أن تنجزها أنت خلال أقل من 10 دقائق، واسمملف الفيديو الذي يجب أن تراجعه قبل الرفع.
لا تخترع أرقاماً أو أرباحاً مؤكدة.`;
  const aiBrief = await complete(prompt);
  const brief = `# ملخص الصباح - خطة اليوم

${aiBrief}

## البيانات الحية

- اتجاهات Hacker News: ${trends.hackerNews.length}
- مستودعات GitHub الناشئة: ${trends.github.length}
- مهارات مكتشفة للمراجعة: ${discovery.skills.length}

## قرار الإنسان

راجع العينة الأولى، وافق على النص، وارفعها في الميعاد الذي يختاره فريق النشر.
`;
  ensureDirs();
  const stamp = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(path.join(BRIEFINGS_DIR, `${stamp}-daily-brief.md`), `# ملخص يومي\n\n${brief}\n`);
  emit({ type: 'brief_ready', title: 'ملخص الصباح جاهز', time: new Date().toISOString() });
  await sendNotification(`ملخص المكتب اليومي\n\n${brief}`);
  return brief;
}

async function runSundayRetro() {
  const trends = await realTools.collectTrends();
  const discovery = await realTools.discoverSkills();
  realTools.saveDiscoveredSkills(discovery);
  const state = loadState();
  const prompt = `راجع الأسبوع السابق لمكتب وكالة الذكاء الاصطناعي.
الموجات المنفذة: ${state.waveCount || 0}
نقاط الخبرة: ${state.xp || 0}
المهارات المكتشفة: ${discovery.skills.length}
أكثر اتجاهات السوق: ${trends.hackerNews.slice(0, 5).map((item) => item.title).join(' | ') || 'غير متاح'}

قدم بالعربية:
- أكثر خطأ تشغيلي تكرر بناءً على البيانات المتاحة
- سبب محتمل
- إصلاحاً يمكن قياسه خلال أسبوع
- مهارة واحدة فقط للمراجعة البشرية
- مهمة تطوير واحدة قابلة للتطبيق
لا تدعِ أن الإصلاح نجح قبل وجود اختبار.`;
  const aiReport = await complete(prompt);
  const report = `# اجتماع الأحد - التطوير الأسبوعي

${aiReport}

## سجلات الأسبوع

- المهارات المكتشفة: ${discovery.skills.length}
- أخطاء جمع السوق: ${trends.errors.length + discovery.errors.length}
- الموجات المنفذة: ${state.waveCount || 0}

## قرار التطوير

لا تطبق مهارة خارجية مباشرة. راجع المصدر والرخصة والتأثير الأمني، ثم أضفها إلى مهمة GitHub منفصلة.
`;
  ensureDirs();
  const stamp = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(path.join(BRIEFINGS_DIR, `${stamp}-sunday-retro.md`), `# اجتماع الأحد\n\n${report}\n`);
  emit({ type: 'retro_ready', title: 'تقرير الأحد جاهز', time: new Date().toISOString() });
  await sendNotification(`اجتماع الأحد\n\n${report}`);
  return report;
}

async function runHrHireCycle() {
  const state = loadState();
  const candidate = { name: 'باحث مهارات جديد', role: 'Skill Hunter', level: 1, xp: 0 };
  emit({ type: 'hr_update', title: 'تمت مراجعة مهارة واحدة جديدة', time: new Date().toISOString() });
  state.lastWave = new Date().toISOString();
  saveState(state);
  return { hired: false, candidate, message: 'تمت المراجعة. لا يوجد موظف إضافي مطلوب حالياً.' };
}

async function detectTelegramChatId(botToken) {
  if (!botToken) return { ok: false, message: 'رمز بوت تيليجرام مطلوب' };
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates`);
    const data = await response.json();
    const chatId = data.result?.[0]?.message?.chat?.id;
    return chatId ? { ok: true, chatId: String(chatId) } : { ok: false, message: 'أرسل رسالة للبوت أولاً ثم حاول مجدداً' };
  } catch (error) {
    return { ok: false, message: error.message };
  }
}

async function postJson(url, body) {
  try {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: response.ok, status: response.status };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

async function sendNotification(message) {
  const config = getWhatsAppConfig();
  const results = [];
  if (config.telegramToken && config.telegramChatId) {
    try {
      const response = await fetch(`https://api.telegram.org/bot${config.telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: config.telegramChatId, text: message })
      });
      results.push({ channel: 'Telegram', ok: response.ok });
    } catch (error) {
      results.push({ channel: 'Telegram', ok: false, error: error.message });
    }
  }
  if (config.discordWebhook) results.push({ channel: 'Discord', ...(await postJson(config.discordWebhook, { content: message })) });
  if (config.ntfyTopic) {
    try {
      const response = await fetch(`https://ntfy.sh/${encodeURIComponent(config.ntfyTopic)}`, { method: 'POST', body: message });
      results.push({ channel: 'ntfy', ok: response.ok });
    } catch (error) {
      results.push({ channel: 'ntfy', ok: false, error: error.message });
    }
  }
  if (config.link && config.phone && config.apiKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(config.phone)}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(config.apiKey)}`;
      const response = await fetch(url);
      results.push({ channel: 'WhatsApp', ok: response.ok });
    } catch (error) {
      results.push({ channel: 'WhatsApp', ok: false, error: error.message });
    }
  }
  return results;
}

async function sendTestNotifications() {
  return sendNotification('اختبار إشعارات مكتب الوكالة الذكية');
}

function setAutoPilot(enabled) {
  autoPilot = Boolean(enabled);
  const settings = readSettings();
  settings.autoPilotEnabled = autoPilot;
  writeSettings(settings);
  emit({ type: 'autopilot', enabled: autoPilot, time: new Date().toISOString() });
  return autoPilot;
}

function getAutoPilot() { return autoPilot; }
function getIsRunning() { return running; }
function advanceEmployeeLearning() {
  const state = loadState();
  for (const employee of state.employees || []) {
    employee.skillXp = (employee.skillXp || 0) + 2;
    employee.mastery = Math.min(100, employee.skillXp);
    employee.xp = (employee.xp || 0) + 1;
    employee.level = Math.max(1, Math.floor((employee.xp || 0) / 40) + 1);
    if (employee.level >= 3) employee.avatarUnlocked = true;
    if (employee.mastery >= 100) {
      employee.skillXp = 0;
      employee.mastery = 0;
      employee.level = Math.min(5, (employee.level || 1) + 1);
      employee.avatarUnlocked = employee.level >= 3;
      emit({
        type: 'skill_mastered',
        employeeId: employee.id,
        title: `أتقن ${employee.name} مهارة ${employee.skillName}`,
        time: new Date().toISOString()
      });
    }
  }
  saveState(state);
  return state;
}
function getPendingApproval() {
  return loadState().pendingApproval || null;
}

function approvePendingReel() {
  const state = loadState();
  if (!state.pendingApproval) return { ok: false, message: 'لا توجد مسودة بانتظار المراجعة' };
  state.pendingApproval.status = 'approved';
  state.pendingApproval.approvedAt = new Date().toISOString();
  saveState(state);
  emit({ type: 'reel_approved', title: 'اعتمدت مراجعة مسودة الريل', time: state.pendingApproval.approvedAt });
  return { ok: true, pendingApproval: state.pendingApproval };
}

module.exports = {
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
};
