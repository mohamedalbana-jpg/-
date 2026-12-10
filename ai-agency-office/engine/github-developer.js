const { spawnSync } = require('child_process');

function runGh(args) {
  const result = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(result.stderr?.trim() || result.stdout?.trim() || 'فشل أمر GitHub CLI');
  return result.stdout.trim();
}

function getRepo() {
  return process.env.GITHUB_DEVELOPER_REPO || 'mohamedalbana-jpg/-';
}

function createDevelopmentTask(title, prompt) {
  const repo = getRepo();
  const body = [
    '## مهمة مطور GitHub',
    '',
    prompt,
    '',
    '## قواعد التنفيذ',
    '- نفذ المهمة داخل فرع مستقل.',
    '- استخدم الأدوات والـskills المتاحة في بيئة GitHub.',
    '- أضف اختبارات موجزة عند تعديل سلوك قابل للاختبار.',
    '- أنشئ Pull Request للمراجعة ولا تدفع تغييرات مباشرة إلى main.',
    '- لا تضف أسراراً أو مفاتيح API.',
  ].join('\n');

  const output = runGh([
    'issue', 'create',
    '--repo', repo,
    '--title', title,
    '--body', body
  ]);
  const issueUrl = output.match(/https:\/\/github\.com\/[^\s]+\/issues\/\d+/)?.[0];
  if (!issueUrl) throw new Error('تم إنشاء المهمة لكن تعذر قراءة رابط Issue');

  const number = Number(issueUrl.split('/').pop());
  let copilotAssigned = false;
  try {
    runGh([
      'api', '--method', 'POST',
      `repos/${repo}/issues/${number}/assignees`,
      '-f', 'assignees[]=copilot-swe-agent[bot]'
    ]);
    copilotAssigned = true;
  } catch (error) {
    copilotAssigned = false;
  }

  return {
    ok: true,
    repo,
    number,
    url: issueUrl,
    copilotAssigned,
  };
}

function listDevelopmentTasks() {
  const repo = getRepo();
  const output = runGh([
    'issue', 'list',
    '--repo', repo,
    '--state', 'all',
    '--limit', '10',
    '--json', 'number,title,state,url,createdAt,updatedAt'
  ]);
  return JSON.parse(output);
}

module.exports = {
  getRepo,
  createDevelopmentTask,
  listDevelopmentTasks,
};
