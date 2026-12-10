const PROVIDER_ORDER = ['gemini', 'groq', 'github'];

function getActiveProvider() {
  if (process.env.OPENAI_API_KEY) return { id: 'openai', name: 'OpenAI' };
  if (process.env.GEMINI_API_KEY) return { id: 'gemini', name: 'Google Gemini' };
  if (process.env.GROQ_API_KEY) return { id: 'groq', name: 'Groq' };
  if (process.env.OPENROUTER_API_KEY) return { id: 'openrouter', name: 'OpenRouter' };
  if (process.env.GITHUB_TOKEN) return { id: 'github', name: 'GitHub Models' };
  return { id: 'demo', name: 'المحرك التجريبي الذكي' };
}

async function complete(prompt) {
  const attempts = [];
  if (process.env.OPENAI_API_KEY) attempts.push(() => completeOpenAI(prompt));
  if (process.env.GEMINI_API_KEY) attempts.push(() => completeGemini(prompt));
  if (process.env.GROQ_API_KEY) attempts.push(() => completeOpenAiCompatible(prompt, 'https://api.groq.com/openai/v1/chat/completions', process.env.GROQ_API_KEY, process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'));
  if (process.env.OPENROUTER_API_KEY) attempts.push(() => completeOpenAiCompatible(prompt, 'https://openrouter.ai/api/v1/chat/completions', process.env.OPENROUTER_API_KEY, process.env.OPENROUTER_MODEL || 'openrouter/free'));
  if (process.env.GITHUB_TOKEN) attempts.push(() => completeOpenAiCompatible(prompt, 'https://models.inference.ai.azure.com/chat/completions', process.env.GITHUB_TOKEN, process.env.GITHUB_MODEL || 'gpt-4o-mini'));

  const errors = [];
  for (const attempt of attempts) {
    try {
      const result = await attempt();
      if (result) return result;
    } catch (error) {
      if (/429|quota|rate|resource exhausted/i.test(error.message)) {
        errors.push(error.message);
        continue;
      }
      errors.push(error.message);
    }
  }
  if (attempts.length) {
    console.error(`All configured AI providers failed: ${errors.join(' | ')}`);
  }
  return demoComplete(prompt);
}

async function completeOpenAI(prompt) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-5.4-mini',
      messages: [
        { role: 'system', content: 'أنت مدير تنفيذي لمكتب وكالة ذكاء اصطناعي عربي. أجب بإيجاز وعملياً.' },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (!response.ok) throw new Error(`OpenAI request failed: ${response.status}`);
  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

async function completeGemini(prompt) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  if (!response.ok) throw new Error(`Gemini request failed: ${response.status}`);
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n') || '';
}

async function completeOpenAiCompatible(prompt, url, token, model) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: 'أنت مدير تنفيذي لمكتب وكالة ذكاء اصطناعي عربي. أجب بإيجاز وعملياً.' }, { role: 'user', content: prompt }],
      temperature: 0.7
    })
  });
  if (!response.ok) throw new Error(`LLM request failed: ${response.status}`);
  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

function demoComplete(prompt) {
  const niche = process.env.AGENCY_NICHE || 'أتمتة الذكاء الاصطناعي';
  if (/retro|سوداء|أحد|weekly/i.test(prompt)) {
    return `راجعنا مهام الأسبوع في مجال ${niche}. نوصي بتثبيت خطة تجريبية واحدة، قياس النتيجة، ثم توسيع ما نجح فقط.`;
  }
  if (/brief|ملخص|daily|اليوم/i.test(prompt)) {
    return `اليوم: اختر فرصة محتوى واحدة، نفذ اختباراً صغيراً، واحصل على بيانات واضحة قبل التوسع.`;
  }
  return `خطة عمل للـ${niche}: حدد المشكلة، جهز أصغر اختبار قابل للقياس، نفذه خلال يوم، ثم راجع النتيجة وحولها إلى ملف تسليم قابل للاستخدام.`;
}

module.exports = { getActiveProvider, complete };
