/* ReviewKit business module: review digest + reply drafts (file import, no API).
   Flow: import reviews (CSV file or pasted text, local) → Gemini BYOK generates a trend
   summary (sentiment/topic distribution) + per-review reply drafts (3 tones) → save to
   IndexedDB → export CSV/Markdown. v1 does not connect to review platforms (zero compliance).
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   Manual and AI limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'review',
  title: 'Reviews',
  order: 70,
  async init(ctx) {
    const api = makeReview(ctx.config, ctx);
    ctx.review = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeReview(config, ctx) {
  const cfg = config || {};
  const manualLimit = makeLimit({ prefix: cfg.limitPrefix || 'reviewkit_manual_', max: cfg.manualMax || 10 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'reviewkit_ai_', max: 20 });

  const SOURCES = ['Google', 'Yelp', 'Shopify', 'Pasted'];
  const TONES = ['Professional', 'Friendly', 'Apologetic'];

  const REPLY_PROMPT = 'You are a small-business customer-reply writer. Given a review and a tone, write a short reply draft. Respond with JSON only: {"reply":"..."}. Keep it under 80 words, no claims, no promises. JSON only.';
  const SUMMARY_PROMPT = 'You are a review analyst. Given imported reviews, produce a short trend summary. Respond with JSON only: {"sentiment":"...","topics":["..."],"highlights":["..."],"weaknesses":["..."]}. JSON only.';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nowIso() { return new Date().toISOString(); }
  function csvCell(s) {
    const v = String(s == null ? '' : s);
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function parseCsv(text) {
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    const rows = [];
    for (const line of lines) {
      const cells = [];
      let cur = '', inQ = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (inQ) {
          if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
          else if (c === '"') inQ = false;
          else cur += c;
        } else {
          if (c === '"') inQ = true;
          else if (c === ',') { cells.push(cur); cur = ''; }
          else cur += c;
        }
      }
      cells.push(cur);
      rows.push(cells);
    }
    return rows;
  }
  function mockReply(rec, tone) {
    const rate = Number(rec.rating) || 5;
    const open = tone === 'Apologetic' ? 'Thank you for your feedback, and I am sorry about your experience.' :
      tone === 'Friendly' ? 'Thanks so much for sharing!' : 'Thank you for your review.';
    const body = rate >= 4 ? 'We are glad you enjoyed it. We look forward to serving you again.' :
      rate <= 2 ? 'We appreciate your honesty and are working to fix this. Please reach out so we can make it right.' :
        'Your feedback helps us improve. We appreciate you taking the time.';
    return { reply: open + ' ' + body };
  }
  function mockSummary(rows) {
    const rates = rows.map((r) => Number(r.rating)).filter((x) => isFinite(x) && x > 0);
    const avg = rates.length ? (rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(1) : '—';
    const pos = rates.filter((x) => x >= 4).length;
    return {
      sentiment: 'Mostly positive (avg ' + avg + ' stars, ' + pos + '/' + rates.length + ' at 4+).',
      topics: ['Service quality', 'Turnaround time', 'Value'],
      highlights: ['Fast and friendly support', 'Clear communication'],
      weaknesses: ['Occasional wait times']
    };
  }

  async function list() {
    const rows = await ctx.db.getAll('reviews');
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async function add(rec) {
    if (!ctx.pro.isPro() && !manualLimit.canUse()) {
      return { ok: false, error: 'Manual review limit reached for this month (up to ' + manualLimit.max + '). Pro removes the limit.' };
    }
    rec = Object.assign({ sourceKind: 'manual', createdAt: nowIso(), updatedAt: nowIso() }, rec);
    const id = await ctx.db.add('reviews', rec);
    manualLimit.recordUsage();
    return { ok: true, id };
  }

  /* Bulk import of the user's own reviews — not limited (it is the user's data). */
  async function importRows(rows) {
    let count = 0;
    for (const r of rows) {
      const text = (r.text || '').trim();
      if (!text) continue;
      const rec = Object.assign({ sourceKind: 'file', createdAt: nowIso(), updatedAt: nowIso() }, r, { text });
      await ctx.db.add('reviews', rec);
      count += 1;
    }
    return { ok: true, count };
  }

  async function remove(id) { return ctx.db.remove('reviews', id); }

  async function generateReply(input, opts) {
    opts = opts || {};
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI reply limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
    }
    if (opts.mock) {
      aiLimit.recordUsage();
      return { ok: true, data: mockReply(input, input.tone) };
    }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const inputText = REPLY_PROMPT + '\n\nRating: ' + (input.rating || 5) + '/5\nTone: ' + (input.tone || 'Professional') + '\nReview:\n' + (input.text || '');
    const r = await ctx.gemini.extract(inputText, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const data = r.data || {};
    if (!data.reply) return { ok: false, error: 'Generation did not return a reply. Try again.' };
    aiLimit.recordUsage();
    return { ok: true, data };
  }

  async function generateSummary(opts) {
    opts = opts || {};
    const rows = await list();
    if (!rows.length) return { ok: false, error: 'No reviews to summarize. Import some first.' };
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI summary limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
    }
    if (opts.mock) {
      aiLimit.recordUsage();
      return { ok: true, data: mockSummary(rows) };
    }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const inputText = SUMMARY_PROMPT + '\n\n' + rows.map((r) => (r.rating || 5) + '/5 [' + (r.source || '') + '] ' + (r.text || '')).join('\n');
    const r = await ctx.gemini.extract(inputText, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const data = r.data || {};
    if (!data.sentiment) return { ok: false, error: 'Summary generation did not return valid output. Try again.' };
    aiLimit.recordUsage();
    return { ok: true, data };
  }

  async function saveDraft(id, draft, tone) {
    return ctx.db.update('reviews', id, { draft, tone });
  }

  function summaryToText(s) {
    const out = ['Sentiment: ' + (s.sentiment || '')];
    if (s.topics && s.topics.length) out.push('', 'Topics:', s.topics.map((t) => '- ' + t).join('\n'));
    if (s.highlights && s.highlights.length) out.push('', 'Highlights:', s.highlights.map((t) => '- ' + t).join('\n'));
    if (s.weaknesses && s.weaknesses.length) out.push('', 'To improve:', s.weaknesses.map((t) => '- ' + t).join('\n'));
    return out.join('\n');
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Review inbox</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($19)</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Import reviews (local, no API)</h3>' +
        '<label><span>CSV file or pasted text (columns: author, source, rating, text)</span><textarea data-x="paste" rows="5" placeholder="Jordan Lee,Google,5,Great service and fast support&#10;Sam Ortiz,Yelp,2,Order arrived late"></textarea></label>' +
        '<div class="row"><input data-x="file" type="file" accept=".csv,text/csv,text/plain" /><button class="ghost" data-x="import">Import</button></div>' +
        '<p class="muted small" data-x="status">Import exports from Google/Yelp/Shopify or paste text. Imported files stay on your device; we do not connect to review platforms. When you use AI, only the current review set goes from your browser to your provider.</p>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Add review manually</h3>' +
        '<div class="grid2">' +
          '<label><span>Author</span><input data-x="author" placeholder="Jordan Lee" /></label>' +
          '<label><span>Source</span><select data-x="source">' + SOURCES.map((s) => '<option>' + s + '</option>').join('') + '</select></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Rating (1-5)</span><input data-x="rating" type="number" min="1" max="5" value="5" /></label>' +
          '<label><span>Topic</span><input data-x="topic" placeholder="Service quality" /></label>' +
        '</div>' +
        '<label><span>Review text</span><textarea data-x="text" rows="3" placeholder="Great service and fast support"></textarea></label>' +
        '<button class="primary" data-x="add">Add review</button>' +
      '</div>' +
      '<div class="panel narrow" data-x="replyBox" hidden>' +
        '<div class="row between"><h3 data-x="replyTitle">Reply draft</h3>' +
        '<div><button class="ghost" data-x="saveDraft">Save draft</button>' +
        '<button class="ghost" data-x="copyReply">Copy</button></div></div>' +
        '<pre data-x="reply" class="muted small"></pre>' +
      '</div>' +
      '<div class="panel narrow" data-x="summaryBox" hidden>' +
        '<div class="row between"><h3>Trend summary</h3>' +
        '<button class="ghost" data-x="copySummary">Copy</button></div>' +
        '<pre data-x="summary" class="muted small"></pre>' +
      '</div>' +
      '<div class="panel narrow"><h3>Reviews</h3>' +
        '<div class="row"><button class="ghost" data-x="summaryBtn">Generate summary</button>' +
        '<button class="ghost" data-x="exportAll">Export CSV</button>' +
        '<label class="inline"><input data-x="mock" type="checkbox" /> Mock (offline test)</label></div>' +
        '<div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());
    let lastReply = null;
    const renderLimits = () => {
      q('limits').textContent = 'Free limits this month — manual: ' + manualLimit.remaining() + '/' + manualLimit.max +
        ' · AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
    };
    const renderList = async () => {
      const rows = await list();
      const box = q('list');
      if (!rows.length) { box.innerHTML = '<p class="empty">No reviews yet. Import or add one above.</p>'; return; }
      box.innerHTML = '<div class="table-wrap"><table class="mini"><thead><tr>' +
        '<th></th><th>Rating</th><th>Source</th><th>Topic</th><th>Text</th><th></th></tr></thead><tbody>' +
        rows.map((r, i) => '<tr><td><input type="radio" name="pick" data-pick="' + r.id + '"' + (i === 0 ? ' checked' : '') + ' /></td>' +
          '<td>' + esc(r.rating) + '</td><td>' + esc(r.source) + '</td><td>' + esc(r.topic || '-') + '</td>' +
          '<td>' + esc(String(r.text || '').slice(0, 60)) + '</td>' +
          '<td><button class="btn-inline danger" data-del="' + r.id + '">Delete</button></td></tr>').join('') +
        '</tbody></table></div>' +
        '<div class="row" style="margin-top:10px"><label><span>Tone</span><select data-x="tone">' +
          TONES.map((t) => '<option>' + t + '</option>').join('') + '</select></label>' +
        '<button class="primary" data-x="replyBtn">Generate reply</button></div>';
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Delete this review?')) return;
        await remove(Number(b.dataset.del)); renderList();
      }));
      box.querySelector('[data-x="replyBtn"]').addEventListener('click', async () => {
        const pick = box.querySelector('input[name="pick"]:checked');
        const rowsNow = await list();
        if (!rowsNow.length) { q('status').textContent = 'Add a review first.'; return; }
        const rec = rowsNow.find((r) => String(r.id) === (pick && pick.dataset.pick)) || rowsNow[0];
        const tone = box.querySelector('[data-x="tone"]').value;
        q('status').textContent = 'Generating reply…';
        const r = await generateReply({ rating: rec.rating, text: rec.text, tone }, { mock: q('mock').checked });
        if (!r.ok) { q('status').textContent = r.error; return; }
        lastReply = { id: rec.id, text: r.data.reply, tone };
        q('replyBox').hidden = false;
        q('replyTitle').textContent = 'Reply draft — ' + (rec.author || 'Review') + ' (' + tone + ')';
        q('reply').textContent = r.data.reply;
        q('status').textContent = 'Reply ready. Save or copy, then paste into your platform.';
        renderLimits();
      });
    };

    q('import').addEventListener('click', async () => {
      const f = q('file').files && q('file').files[0];
      let text = q('paste').value;
      if (f) { text = await f.text(); }
      if (!text.trim()) { q('status').textContent = 'Choose a file or paste text first.'; return; }
      const parsed = parseCsv(text);
      const rows = [];
      const hasHeader = /author|rating|text/i.test(String(parsed[0] && parsed[0][0] || ''));
      const body = hasHeader ? parsed.slice(1) : parsed;
      for (const c of body) {
        const author = (c[0] || '').trim();
        const source = (c[1] || '').trim() || 'Pasted';
        const rating = Number(c[2]) || 5;
        const txt = c.slice(3).join(',').trim() || c[2] || '';
        rows.push({ author, source: SOURCES.includes(source) ? source : 'Pasted', rating, topic: '', text: txt });
      }
      if (!rows.length) { q('status').textContent = 'No review rows found. Check the format.'; return; }
      const res = await importRows(rows);
      if (!res.ok) { q('status').textContent = res.error; return; }
      q('paste').value = ''; q('file').value = '';
      q('status').textContent = 'Imported ' + res.count + ' reviews (local only).';
      renderList();
    });
    q('add').addEventListener('click', async () => {
      const rec = {
        author: q('author').value.trim(), source: q('source').value,
        rating: Number(q('rating').value) || 5, topic: q('topic').value.trim(),
        text: q('text').value.trim()
      };
      if (!rec.text) { q('status').textContent = 'Enter review text.'; return; }
      const res = await add(rec);
      if (!res.ok) { q('status').textContent = res.error; return; }
      q('author').value = ''; q('topic').value = ''; q('text').value = '';
      q('status').textContent = 'Review added.';
      renderLimits(); renderList();
    });
    q('saveDraft').addEventListener('click', async () => {
      if (!lastReply) return;
      await saveDraft(lastReply.id, lastReply.text, lastReply.tone);
      q('status').textContent = 'Draft saved to the review.';
      renderList();
    });
    q('copyReply').addEventListener('click', () => {
      if (!lastReply) return;
      if (navigator.clipboard) navigator.clipboard.writeText(q('reply').textContent);
      q('status').textContent = 'Copied to clipboard.';
    });
    q('summaryBtn').addEventListener('click', async () => {
      q('status').textContent = 'Generating summary…';
      const r = await generateSummary({ mock: q('mock').checked });
      if (!r.ok) { q('status').textContent = r.error; return; }
      q('summaryBox').hidden = false;
      q('summary').textContent = summaryToText(r.data);
      q('status').textContent = 'Summary ready.';
      renderLimits();
    });
    q('copySummary').addEventListener('click', () => {
      if (navigator.clipboard) navigator.clipboard.writeText(q('summary').textContent);
      q('status').textContent = 'Copied to clipboard.';
    });
    q('exportAll').addEventListener('click', async () => {
      const rows = await list();
      if (!rows.length) { q('status').textContent = 'No reviews to export.'; return; }
      const lines = ['author,source,rating,topic,text,draft,createdAt'];
      for (const r of rows) {
        lines.push([r.author, r.source, r.rating, r.topic, r.text, r.draft, r.createdAt].map(csvCell).join(','));
      }
      download('reviewkit-reviews.csv', lines.join('\r\n'), 'text/csv');
      q('status').textContent = 'Exported ' + rows.length + ' reviews.';
    });
    renderLimits();
    renderList();
  }

  return { list, add, importRows, remove, generateReply, generateSummary, saveDraft, render, SOURCES, TONES };
}
