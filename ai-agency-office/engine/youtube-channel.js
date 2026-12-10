const fs = require('fs');
const path = require('path');

async function getAccessToken() {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  const refreshToken = process.env.YOUTUBE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('إعدادات YouTube OAuth غير مكتملة');
  }
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token'
  });
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!response.ok) throw new Error(`فشل تجديد رمز YouTube: ${response.status}`);
  const data = await response.json();
  return data.access_token;
}

async function uploadPrivateVideo(filePath, metadata) {
  if (!fs.existsSync(filePath)) throw new Error('ملف الفيديو غير موجود');
  const accessToken = await getAccessToken();
  const size = fs.statSync(filePath).size;
  const snippet = {
    title: String(metadata.title || 'AI Tools Short').slice(0, 100),
    description: String(metadata.description || '').slice(0, 5000),
    tags: ['AI', 'أدوات الذكاء الاصطناعي', 'أتمتة', 'تقنية'],
    categoryId: '28'
  };
  const initiate = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': String(size)
    },
    body: JSON.stringify({
      snippet,
      status: {
        privacyStatus: 'private',
        selfDeclaredMadeForKids: false
      }
    })
  });
  if (!initiate.ok) throw new Error(`فشل بدء رفع YouTube: ${initiate.status}`);
  const uploadUrl = initiate.headers.get('location');
  if (!uploadUrl) throw new Error('لم يعط YouTube رابط رفع');

  const upload = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'video/mp4',
      'Content-Length': String(size)
    },
    body: fs.readFileSync(filePath)
  });
  if (!upload.ok) throw new Error(`فشل رفع YouTube: ${upload.status}`);
  const data = await upload.json();
  return {
    ok: true,
    videoId: data.id,
    privacyStatus: data.status?.privacyStatus || 'private',
    url: `https://studio.youtube.com/video/${data.id}/edit`
  };
}

module.exports = { uploadPrivateVideo };
