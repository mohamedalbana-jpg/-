const stateApi = '/api/state';
let toastTimer;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

async function api(path, options = {}) {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'تعذر تنفيذ الطلب');
  return data;
}

function formatDate(value) {
  if (!value) return 'لا توجد';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'لا توجد';
  return date.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function renderDeskGrid(employees, demoMode) {
  const grid = document.getElementById('deskGrid');
  if (!employees?.length) {
    grid.innerHTML = '<p class="empty-state">لا توجد بيانات موظفين متاحة.</p>';
    return;
  }
  const departments = new Map();
  for (const employee of employees) {
    const department = employee.department || 'الفريق';
    if (!departments.has(department)) departments.set(department, []);
    departments.get(department).push(employee);
  }

  const statusLabels = {
    working: 'يعمل الآن',
    complete: 'سلّم المهمة',
    available: 'جاهز'
  };
  const employeeCard = (employee) => {
    const status = employee.status || 'available';
    const activity = demoMode
      ? status === 'working'
        ? `عرض تجريبي: ${employee.currentTask || 'مهمة نموذجية'}`
        : status === 'complete'
          ? `مخرج تجريبي: ${employee.lastDelivery || 'لا يوجد ملف إنتاج فعلي'}`
          : 'بانتظار ربط مزود ذكاء اصطناعي'
      : status === 'working'
      ? employee.currentTask || 'ينفذ المهمة الحالية'
      : status === 'complete'
        ? employee.lastDelivery ? `سلّم: ${employee.lastDelivery}` : 'أنجز آخر مهمة'
        : 'جاهز لاستلام المهمة التالية';
    const visibleStatus = demoMode && status === 'complete' ? 'قالب' : statusLabels[status] || 'جاهز';
    const safeId = escapeHtml(employee.id);
    return `
      <article class="employee-pod ${escapeHtml(status)}" data-employee="${safeId}" title="${escapeHtml(activity)}">
        <div class="pod-topline">
          <span class="desk-code">${escapeHtml(employee.code)}</span>
          <span class="employee-state"><i class="desk-light"></i>${visibleStatus}</span>
        </div>
        <div class="workstation">
          <div class="employee-sprite" aria-hidden="true">
            <i class="sprite-head"></i><i class="sprite-body"></i><i class="sprite-shadow"></i>
          </div>
          <div class="mini-desk"><i></i><i></i><i></i></div>
          <div class="speech-bubble">${escapeHtml(activity)}</div>
        </div>
        <strong class="desk-name">${escapeHtml(employee.name)}</strong>
        <div class="desk-role">${escapeHtml(employee.role)}</div>
        <div class="desk-learning"><span>${escapeHtml(employee.skillName || 'مهارة الدور')}</span><span>${employee.mastery || 0}%</span></div>
        <div class="desk-mastery"><i style="width:${Math.max(0, Math.min(100, Number(employee.mastery) || 0))}%"></i></div>
        <span class="desk-level">Lv.${Number(employee.level) || 1}</span>
      </article>`;
  };

  grid.innerHTML = [...departments.entries()].map(([department, members], index) => `
    <section class="department-room room-${index % 6}">
      <header class="room-header">
        <div><span class="room-label">قسم ${String(index + 1).padStart(2, '0')}</span><h3>${escapeHtml(department)}</h3></div>
        <span class="room-count">${members.length} موظفين</span>
      </header>
      <div class="room-employees">${members.map(employeeCard).join('')}</div>
    </section>`).join('');
}

function renderActivity(events) {
  const list = document.getElementById('activityList');
  if (!events?.length) {
    list.innerHTML = '<p class="empty-state">سيظهر النشاط هنا عند بدء العمل.</p>';
    return;
  }
  list.innerHTML = events.slice(0, 14).map((event) => `
    <article class="activity-item">
      <strong>${escapeHtml(event.title || 'حدث جديد')}</strong>
      ${event.summary ? `<p>${escapeHtml(event.summary)}</p>` : ''}
      <time>${formatDate(event.time)}</time>
    </article>`).join('');
}

function renderFiles(containerId, files, emptyText) {
  const container = document.getElementById(containerId);
  if (!files?.length) {
    container.innerHTML = `<p class="empty-state">${emptyText}</p>`;
    return;
  }
  container.innerHTML = files.map((file) => `
    <article class="file-card">
      <h3>${file.file}</h3>
      <p>${file.preview.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))}</p>
    </article>`).join('');
}

function fillSettings(config) {
  const form = document.getElementById('settingsForm');
  ['link', 'phone', 'apiKey', 'telegramChatId', 'discordWebhook', 'ntfyTopic'].forEach((name) => {
    form.elements[name].value = config[name] || '';
  });
}

function renderLeads(leads) {
  const list = document.getElementById('leadList');
  if (!leads?.length) {
    list.innerHTML = '<p class="empty-state">أضف أول عميل محتمل لبدء مسار المبيعات.</p>';
    return;
  }
  list.innerHTML = leads.map((lead) => `
    <article class="lead-card" data-lead="${lead.id}">
      <header>
        <h3>${lead.business || lead.name}</h3>
        <span class="lead-status">${lead.status}</span>
      </header>
      <p>${lead.name} | ${lead.niche} | ${lead.city || 'بدون مدينة'} | ${lead.phone || 'بدون رقم'}</p>
      ${lead.outreach ? `<p>${lead.outreach.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))}</p>` : ''}
      ${lead.campaign ? `<p>${lead.campaign.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))}</p>` : ''}
      <div class="lead-actions">
        <button class="button" type="button" data-lead-action="outreach" data-lead-id="${lead.id}">إنشاء رسالة واتساب</button>
        <button class="button" type="button" data-lead-action="contacted" data-lead-id="${lead.id}">تم التواصل</button>
        <button class="button button-primary" type="button" data-lead-action="client" data-lead-id="${lead.id}">تحويله لعميل</button>
      </div>
    </article>`).join('');
}

function renderGithubTasks(tasks) {
  const list = document.getElementById('githubTaskList');
  if (!tasks?.length) {
    list.innerHTML = '<p class="empty-state">لا توجد مهام GitHub بعد.</p>';
    return;
  }
  list.innerHTML = tasks.map((task) => `
    <article class="lead-card">
      <header>
        <h3>#${task.number} ${task.title}</h3>
        <span class="lead-status">${task.state}</span>
      </header>
      <p><a href="${task.url}" target="_blank" rel="noopener">فتح المهمة على GitHub</a></p>
    </article>`).join('');
}

function renderState(payload) {
  const state = payload.state;
  const employees = state.employees || [];
  const demoMode = payload.provider?.id === 'demo';
  document.getElementById('providerName').textContent = payload.provider?.name || 'تجريبي';
  document.getElementById('modeNotice').hidden = !demoMode;
  document.getElementById('waveMetricLabel').textContent = demoMode ? 'دورات تجريبية' : 'موجات العمل';
  document.getElementById('autopilotLabel').textContent = demoMode ? 'تشغيل تلقائي تجريبي' : 'القيادة الذاتية';
  document.getElementById('waveCount').textContent = state.waveCount || 0;
  document.getElementById('xpCount').textContent = `${state.xp || 0} XP`;
  document.getElementById('activeCount').textContent = `${employees.filter((item) => item.status === 'working').length}/${employees.length || 15}`;
  document.getElementById('lastWave').textContent = formatDate(state.lastWave);
  document.getElementById('autopilotToggle').checked = Boolean(payload.autoPilotEnabled);
  renderDeskGrid(employees, demoMode);
  renderActivity(state.recentEvents);
  renderFiles('deliverablesList', payload.deliverables, 'لا توجد تسليمات بعد.');
  renderFiles('briefingsList', payload.briefings, 'لا توجد تقارير بعد.');
  fillSettings(payload.whatsappConfig || {});
  renderLeads(payload.leads || []);
  renderGithubTasks(payload.githubTasks || []);

  const status = document.getElementById('officeStatus');
  status.classList.toggle('running', Boolean(payload.isRunning));
  status.innerHTML = `<i></i> ${payload.isRunning ? 'المكتب يعمل' : 'جاهز'}`;
  document.getElementById('startWave').disabled = Boolean(payload.isRunning);

  const approval = payload.pendingApproval;
  const approveButton = document.getElementById('approveReel');
  if (approval) {
    const isPending = approval.status === 'pending';
    document.getElementById('approvalTitle').textContent = isPending
      ? 'مسودة ريل جاهزة لمراجعتك'
      : 'تم اعتماد مسودة الريل';
    document.getElementById('approvalFiles').textContent = [
      approval.voiceFile ? `الصوت: ${approval.voiceFile}` : '',
      approval.reelFile ? `الفيديو: ${approval.reelFile}` : ''
    ].filter(Boolean).join(' | ');
    approveButton.disabled = !isPending;
  } else {
    document.getElementById('approvalTitle').textContent = 'لا توجد مسودة بانتظار الاعتماد';
    document.getElementById('approvalFiles').textContent = '';
    approveButton.disabled = true;
  }
}

async function loadState() {
  try {
    const payload = await api(stateApi);
    renderState(payload);
  } catch (error) {
    showToast(error.message);
  }
}

document.querySelectorAll('.nav-item').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.remove('active'));
    document.querySelectorAll('.content-section').forEach((section) => section.classList.remove('active'));
    button.classList.add('active');
    const section = document.getElementById(`section-${button.dataset.section}`);
    section.classList.add('active');
    document.getElementById('pageTitle').textContent = button.textContent;
  });
});

document.getElementById('startWave').addEventListener('click', async () => {
  try {
    const result = await api('/api/wave', { method: 'POST' });
    showToast(result.message);
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('dailyBrief').addEventListener('click', async () => {
  try {
    await api('/api/daily-brief', { method: 'POST' });
    showToast('تم إنشاء ملخص الصباح');
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('sundayRetro').addEventListener('click', async () => {
  try {
    await api('/api/sunday-retro', { method: 'POST' });
    showToast('تم إنشاء تقرير الأحد');
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('hrReview').addEventListener('click', async () => {
  try {
    const result = await api('/api/hr/hire', { method: 'POST' });
    showToast(result.message);
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('autopilotToggle').addEventListener('change', async (event) => {
  try {
    await api('/api/autopilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: event.target.checked })
    });
    showToast(event.target.checked ? 'تم تفعيل القيادة الذاتية' : 'تم إيقاف القيادة الذاتية');
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('settingsForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const body = Object.fromEntries(form.entries());
  try {
    await api('/api/settings/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    showToast('تم حفظ الإعدادات');
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('testNotifications').addEventListener('click', async () => {
  try {
    const result = await api('/api/test-notifications', { method: 'POST' });
    showToast(result.results?.length ? 'تم إرسال طلب الاختبار' : 'لا توجد قناة مفعلة');
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('approveReel').addEventListener('click', async () => {
  try {
    const result = await api('/api/reels/approve', { method: 'POST' });
    showToast('اعتمدت المسودة للمراجعة النهائية');
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('leadForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.target).entries());
  try {
    await api('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    event.target.reset();
    showToast('تمت إضافة الفرصة البيعية');
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('leadList').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-lead-action]');
  if (!button) return;
  const id = button.dataset.leadId;
  const action = button.dataset.leadAction;
  try {
    if (action === 'outreach') {
      await api(`/api/leads/${id}/outreach`, { method: 'POST' });
      showToast('تم إعداد رسالة واتساب للمراجعة');
    } else {
      await api(`/api/leads/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: action })
      });
      showToast(action === 'client' ? 'تم تحويل الفرصة إلى عميل' : 'تم تحديث حالة التواصل');
    }
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('githubTaskForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.target).entries());
  try {
    const result = await api('/api/github/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    event.target.reset();
    showToast(result.task.copilotAssigned ? 'تم تكليف Copilot بالمهمة' : 'تم إنشاء Issue للمراجعة اليدوية');
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

document.getElementById('youtubeImportForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.target).entries());
  const output = document.getElementById('youtubeImportResult');
  try {
    output.innerHTML = '<p class="empty-state">جارٍ التحقق والتنزيل والمونتاج...</p>';
    const result = await api('/api/youtube/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    output.innerHTML = `
      <article class="lead-card">
        <h3>تم إنشاء النسخة الرأسية للمراجعة</h3>
        <p>${result.reel.fileName}</p>
        <p>لن يتم رفع الفيديو حتى يتم اعتماد إعدادات YouTube OAuth والمراجعة البشرية.</p>
      </article>`;
  } catch (error) {
    output.innerHTML = `<p class="empty-state">${error.message}</p>`;
  }
});

const events = new EventSource('/api/events');
events.onmessage = (message) => {
  try {
    const event = JSON.parse(message.data);
    if (event.type === 'desk_update') {
      const desk = document.querySelector(`[data-employee="${event.employeeId}"]`);
      if (desk) desk.className = `desk ${event.status}`;
    }
    loadState();
  } catch (error) {
    console.error(error);
  }
};

loadState();
