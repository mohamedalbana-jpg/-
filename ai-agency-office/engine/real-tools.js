const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const WORKSPACE = path.join(ROOT, 'workspace');
const SKILLS_DIR = path.join(WORKSPACE, 'skills');
const DELIVERABLES_DIR = path.join(WORKSPACE, 'deliverables');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeName(value, fallback = 'deliverable') {
  const name = String(value || '')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
    .replace(/\.{2,}/g, '-')
    .replace(/[^\p{L}\p{N}_.-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return name || fallback;
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function writeDeliverable(name, content, extension = '.md') {
  ensureDir(DELIVERABLES_DIR);
  const fileName = `${safeName(name, 'deliverable')}-${stamp()}${extension}`;
  const fullPath = path.join(DELIVERABLES_DIR, fileName);
  fs.writeFileSync(fullPath, content, 'utf8');
  return { fileName, fullPath };
}

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, { headers: { 'User-Agent': 'AI-Agency-Office', ...headers } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

async function collectTrends() {
  const errors = [];
  let hackerNews = [];
  let github = [];

  try {
    const ids = await fetchJson('https://hacker-news.firebaseio.com/v0/topstories.json');
    const selected = ids.slice(0, 12);
    const items = await Promise.all(selected.map((id) =>
      fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).catch(() => null)
    ));
    hackerNews = items
      .filter((item) => item && item.title)
      .map((item) => ({ title: item.title, url: item.url || `https://news.ycombinator.com/item?id=${item.id}`, score: item.score || 0 }))
      .slice(0, 8);
  } catch (error) {
    errors.push(`Hacker News: ${error.message}`);
  }

  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const data = await fetchJson(`https://api.github.com/search/repositories?q=ai+agents+created:%3E${since}&sort=stars&order=desc&per_page=8`);
    github = (data.items || []).map((repo) => ({
      name: repo.full_name,
      description: repo.description || '',
      url: repo.html_url,
      stars: repo.stargazers_count
    }));
  } catch (error) {
    errors.push(`GitHub: ${error.message}`);
  }

  return { collectedAt: new Date().toISOString(), hackerNews, github, errors };
}

async function discoverSkills() {
  const queries = [
    'ai-agent skill',
    'llm automation',
    'autonomous agent framework'
  ];
  const discovered = [];
  const errors = [];

  for (const query of queries) {
    try {
      const data = await fetchJson(`https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=5`);
      for (const repo of data.items || []) {
        discovered.push({
          name: repo.full_name,
          description: repo.description || '',
          url: repo.html_url,
          stars: repo.stargazers_count,
          query
        });
      }
    } catch (error) {
      errors.push(`${query}: ${error.message}`);
    }
  }

  const unique = [];
  const seen = new Set();
  for (const skill of discovered) {
    if (!seen.has(skill.name)) {
      seen.add(skill.name);
      unique.push(skill);
    }
  }
  return { discoveredAt: new Date().toISOString(), skills: unique.slice(0, 12), errors };
}

function saveDiscoveredSkills(discovery) {
  ensureDir(SKILLS_DIR);
  const registryPath = path.join(ROOT, 'data', 'skills-registry.json');
  ensureDir(path.dirname(registryPath));
  const existing = fs.existsSync(registryPath)
    ? JSON.parse(fs.readFileSync(registryPath, 'utf8'))
    : { skills: [] };

  for (const skill of discovery.skills) {
    const skillName = safeName(skill.name.replace('/', '-'), 'github-skill');
    const skillPath = path.join(SKILLS_DIR, `${skillName}.md`);
    const content = `# ${skill.name}\n\nSource: ${skill.url}\n\n${skill.description}\n\n## Evaluation\n\n- GitHub stars: ${skill.stars}\n- Discovery query: ${skill.query}\n- Review before operational use.\n`;
    fs.writeFileSync(skillPath, content, 'utf8');
  }

  const merged = new Map((existing.skills || []).map((skill) => [skill.name, skill]));
  for (const skill of discovery.skills) {
    merged.set(skill.name, {
      name: skill.name,
      level: merged.get(skill.name)?.level || 1,
      source: skill.url,
      description: skill.description,
      discoveredAt: discovery.discoveredAt
    });
  }
  fs.writeFileSync(registryPath, JSON.stringify({ updatedAt: discovery.discoveredAt, skills: [...merged.values()] }, null, 2));
  return registryPath;
}

function hasCommand(command) {
  const lookup = process.platform === 'win32'
    ? spawnSync('where', [command], { encoding: 'utf8' })
    : spawnSync('which', [command], { encoding: 'utf8' });
  return lookup.status === 0;
}

function createTitleVideo(title, duration = 8) {
  if (!hasCommand('ffmpeg')) {
    return { created: false, reason: 'FFmpeg is not installed' };
  }
  ensureDir(DELIVERABLES_DIR);
  const output = path.join(DELIVERABLES_DIR, `title-video-${stamp()}.mp4`);
  const escaped = title.replace(/[:\[\]{}]/g, '').replace(/'/g, '');
  const filter = `drawtext=text='${escaped}':fontcolor=white:fontsize=44:x=(w-text_w)/2:y=(h-text_h)/2`;
  const result = spawnSync('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', `color=c=0x0f0e12:s=1280x720:d=${duration}`,
    '-vf', filter,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-t', String(duration),
    output
  ], { encoding: 'utf8' });
  if (result.status !== 0) return { created: false, reason: result.stderr?.slice(-500) || 'FFmpeg failed' };
  return { created: true, fullPath: output, fileName: path.basename(output) };
}

function createVoiceOver(text, filePrefix = 'voice') {
  if (!hasCommand('edge-tts')) return { created: false, reason: 'Edge-TTS is not installed' };
  ensureDir(DELIVERABLES_DIR);
  const output = path.join(DELIVERABLES_DIR, `${filePrefix}-${stamp()}.mp3`);
  const result = spawnSync('edge-tts', [
    '--voice', 'ar-EG-SalmaNeural',
    '--text', text,
    '--write-media', output
  ], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  if (result.status !== 0) return { created: false, reason: result.stderr?.slice(-500) || 'Edge-TTS failed' };
  return { created: true, fullPath: output, fileName: path.basename(output) };
}

function createReelDraft(voicePath, title = 'AI Agency Reel', duration = 45) {
  if (!hasCommand('ffmpeg')) return { created: false, reason: 'FFmpeg is not installed' };
  if (!fs.existsSync(voicePath)) return { created: false, reason: 'Voice-over file missing' };
  ensureDir(DELIVERABLES_DIR);
  const output = path.join(DELIVERABLES_DIR, `reel-draft-${stamp()}.mp4`);
  const result = spawnSync('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', `color=c=0x0f0e12:s=1080x1920:d=${duration}`,
    '-i', voicePath,
    '-vf', `drawtext=text='${title.replace(/'/g, '')}':fontcolor=white:fontsize=54:x=(w-text_w)/2:y=120`,
    '-c:v', 'libx264',
    '-c:a', 'aac',
    '-shortest',
    '-pix_fmt', 'yuv420p',
    output
  ], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  if (result.status !== 0) return { created: false, reason: result.stderr?.slice(-700) || 'FFmpeg failed' };
  return { created: true, fullPath: output, fileName: path.basename(output) };
}

function extractVideoId(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) return parsed.pathname.slice(1);
    return parsed.searchParams.get('v') || '';
  } catch {
    return '';
  }
}

async function verifyOwnedYouTubeVideo(url) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  const channelId = process.env.YOUTUBE_CHANNEL_ID;
  const videoId = extractVideoId(url);
  if (!apiKey || !channelId) {
    return { ok: false, reason: 'YOUTUBE_API_KEY and YOUTUBE_CHANNEL_ID are required' };
  }
  if (!videoId) return { ok: false, reason: 'Invalid YouTube URL' };

  const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`);
  if (!response.ok) return { ok: false, reason: `YouTube API returned ${response.status}` };
  const data = await response.json();
  const item = data.items?.[0];
  if (!item) return { ok: false, reason: 'Video was not found' };
  if (item.snippet.channelId !== channelId) {
    return { ok: false, reason: 'Video does not belong to the configured YouTube channel' };
  }
  return { ok: true, videoId, title: item.snippet.title, channelId: item.snippet.channelId };
}

function importOwnedYouTubeVideo(url) {
  if (!hasCommand('yt-dlp')) return { created: false, reason: 'yt-dlp is not installed' };
  ensureDir(DELIVERABLES_DIR);
  const outputTemplate = path.join(DELIVERABLES_DIR, `youtube-source-${stamp()}.%(ext)s`);
  const result = spawnSync('yt-dlp', [
    '-f', 'bv*[height<=1080]+ba/b',
    '--merge-output-format', 'mp4',
    '-o', outputTemplate,
    url
  ], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  if (result.status !== 0) return { created: false, reason: result.stderr?.slice(-700) || 'yt-dlp failed' };
  const candidates = fs.readdirSync(DELIVERABLES_DIR)
    .filter((name) => /^youtube-source-.+\.(mp4|mkv|webm)$/i.test(name))
    .map((name) => ({ name, time: fs.statSync(path.join(DELIVERABLES_DIR, name)).mtimeMs }))
    .sort((a, b) => b.time - a.time);
  if (!candidates.length) return { created: false, reason: 'No downloaded video file was found' };
  return { created: true, fullPath: path.join(DELIVERABLES_DIR, candidates[0].name), fileName: candidates[0].name };
}

function createVerticalReel(sourcePath, title = 'AI Tools Reel', duration = 60) {
  if (!hasCommand('ffmpeg')) return { created: false, reason: 'FFmpeg is not installed' };
  if (!fs.existsSync(sourcePath)) return { created: false, reason: 'Source video is missing' };
  ensureDir(DELIVERABLES_DIR);
  const output = path.join(DELIVERABLES_DIR, `vertical-reel-${stamp()}.mp4`);
  const safeTitle = title.replace(/'/g, '').replace(/:/g, '');
  const result = spawnSync('ffmpeg', [
    '-y',
    '-i', sourcePath,
    '-vf', `crop='min(in_w,9*in_h/16)':'min(in_h,16*in_w/9)',scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,drawtext=text='${safeTitle}':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=120`,
    '-t', String(duration),
    '-c:v', 'libx264',
    '-c:a', 'aac',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    output
  ], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  if (result.status !== 0) return { created: false, reason: result.stderr?.slice(-700) || 'FFmpeg failed' };
  return { created: true, fullPath: output, fileName: path.basename(output) };
}

function verifyJsonFile(filePath) {
  try {
    JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  collectTrends,
  discoverSkills,
  saveDiscoveredSkills,
  writeDeliverable,
  createTitleVideo,
  createVoiceOver,
  createReelDraft,
  verifyOwnedYouTubeVideo,
  importOwnedYouTubeVideo,
  createVerticalReel,
  verifyJsonFile
};
