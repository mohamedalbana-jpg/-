const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { complete } = require('./llm-client');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const LEADS_PATH = path.join(DATA_DIR, 'leads.json');

function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(LEADS_PATH)) fs.writeFileSync(LEADS_PATH, '[]');
}

function loadLeads() {
  ensureDataDir();
  try { return JSON.parse(fs.readFileSync(LEADS_PATH, 'utf8')); }
  catch { return []; }
}

function saveLeads(leads) {
  ensureDataDir();
  fs.writeFileSync(LEADS_PATH, JSON.stringify(leads, null, 2));
}

function addLead(input) {
  const leads = loadLeads();
  const lead = {
    id: crypto.randomBytes(8).toString('hex'),
    name: String(input.name || '').trim(),
    business: String(input.business || '').trim(),
    niche: String(input.niche || '').trim(),
    phone: String(input.phone || '').trim(),
    city: String(input.city || '').trim(),
    weakPoint: String(input.weakPoint || '').trim(),
    status: 'lead',
    outreach: '',
    campaign: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  if (!lead.name && !lead.business) throw new Error('اسم الشخص أو اسم المتجر مطلوب');
  leads.unshift(lead);
  saveLeads(leads);
  return lead;
}

async function generateOutreach(id) {
  const leads = loadLeads();
  const lead = leads.find((item) => item.id === id);
  if (!lead) throw new Error('العميل غير موجود');

  const prompt = `اكتب رسالة واتساب قصيرة لمتجر عربي حقيقية ومخصصة.
الاسم: ${lead.name}
المتجر: ${lead.business}
المجال: ${lead.niche}
المدينة: ${lead.city}
أضعف نقطة ملحوظة: ${lead.weakPoint}

لا تستخدم ادعاءات زائفة ولا ارقام مشاهدات ولا احباط المنافس.
اعرض فكرة حملة مجانية واحدة قابلة للتنفيذ خلال 30 ثانية.
انتهِ بسؤال واضح للموافقة على إرسال نموذج جاهز.
لا تعرض عقدا أو سعرًا إلا إذا سألك العميل.`;

  const outreach = await complete(prompt);
  lead.outreach = outreach;
  lead.status = 'draft_ready';
  lead.updatedAt = new Date().toISOString();
  saveLeads(leads);
  return lead;
}

function updateLeadStatus(id, status) {
  const allowed = new Set(['lead', 'draft_ready', 'approved', 'contacted', 'proposal_sent', 'client', 'lost']);
  if (!allowed.has(status)) throw new Error('حالة عميل غير معروفة');
  const leads = loadLeads();
  const lead = leads.find((item) => item.id === id);
  if (!lead) throw new Error('العميل غير موجود');
  lead.status = status;
  lead.updatedAt = new Date().toISOString();
  saveLeads(leads);
  return lead;
}

function createProposal(id, input) {
  const leads = loadLeads();
  const lead = leads.find((item) => item.id === id);
  if (!lead) throw new Error('العميل غير موجود');
  const reels = Number(input.reels) || 15;
  const price = Number(input.price) || 0;
  const currency = String(input.currency || 'EGP').slice(0, 8);
  const payment = String(input.payment || 'اتفق مباشرة مع العميل');
  lead.campaign = [
    `باقة إنتاج شهرية`,
    `عدد الريلز: ${reels}`,
    `خطة نشر: يومية أو محددة حسب الذروة`,
    `السعر: ${price} ${currency}`,
    `استلام الدفع: ${payment}`,
    `تبدأ الإنتاج بعد موافقة بشرية على السكريبت والعينة الأولى`
  ].join('\n');
  lead.status = 'proposal_sent';
  lead.updatedAt = new Date().toISOString();
  saveLeads(leads);
  return lead;
}

function updatePayment(id, input) {
  const leads = loadLeads();
  const lead = leads.find((item) => item.id === id);
  if (!lead) throw new Error('العميل غير موجود');
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new Error('المبلغ غير صالح');
  lead.paidAmount = amount;
  lead.currency = String(input.currency || 'EGP').slice(0, 8);
  lead.paymentStatus = amount > 0 ? 'paid' : 'pending';
  lead.status = amount > 0 ? 'client' : lead.status;
  lead.updatedAt = new Date().toISOString();
  saveLeads(leads);
  return lead;
}

module.exports = {
  loadLeads,
  addLead,
  generateOutreach,
  updateLeadStatus,
  createProposal,
  updatePayment
};
