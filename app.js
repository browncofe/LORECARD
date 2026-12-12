'use strict';

const $ = (s) => document.querySelector(s);
const main = $('#main');
const dialog = $('#dialog');
const box = $('#dialogBody');
const dossierDialog = $('#dossierDialog');
const dossierBox = $('#dossierBody');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (k) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[k]));

const paths = {
  plus: 'M12 5v14M5 12h14',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4',
  search: 'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  share: 'M8 12l8-5m-8 6 8 4M7 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6m11-7a3 3 0 1 1 0 6 3 3 0 0 1 0-6m0 14a3 3 0 1 1 0 6 3 3 0 0 1 0-6',
  more: 'M4 12h2m5 0h2m5 0h2',
  close: 'M5 5l14 14M19 5 5 19',
  copy: 'M8 8h12v13H8zM4 16H3V3h12v1',
  back: 'M19 12H5m6-6-6 6 6 6',
  spark: 'M12 3c0 6-3 9-9 9 6 0 9 3 9 9 0-6 3-9 9-9-6 0-9-3-9-9Z',
  file: 'M5 2h10l4 4v16H5zM14 2v5h5M8 13h8m-8 4h6',
  edit: 'm4 16-1 5 5-1L20 8l-4-4z',
  sort: 'M3 5h17M3 11h12M3 17h7',
  check: 'm4 12 5 5L20 6',
  trash: 'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'
};

const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;

const archiveIcon = () => `<svg class="archive-ico" viewBox="0 0 36 28" aria-hidden="true" fill="currentColor">
  <rect x="2" y="4" width="16" height="3"/><rect x="2" y="9" width="22" height="17" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="24" cy="17" r="7" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="24" cy="17" r="2"/>
  <rect x="6" y="13" width="6" height="2"/><rect x="6" y="17" width="8" height="2"/>
</svg>`;

const waveDivider = () => `<div class="wave-divider" aria-hidden="true">
  <svg viewBox="0 0 520 26" preserveAspectRatio="none" fill="none">
    <circle cx="13" cy="13" r="9" stroke="currentColor" stroke-opacity="0.45" stroke-width="1"/>
    <circle cx="13" cy="13" r="4" fill="currentColor" fill-opacity="0.85"/>
    <path d="M22 13 C 110 2, 220 24, 340 12 C 415 5, 470 16, 520 13" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.1"/>
    <path d="M22 13 C 120 22, 240 4, 360 15 C 430 21, 480 10, 520 13" stroke="currentColor" stroke-opacity="0.28" stroke-width="1"/>
    <path d="M22 13 C 150 10, 260 17, 520 13" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.9"/>
  </svg>
</div>`;

const key = 'lorecard.library.v1';
const aiConfigKey = 'lorecard.ai.v1';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scrambleMap = new WeakMap();

let cards = [];
let storageFault = false;
let query = '';
let modeFilter = 'all';
let order = 'recent';
let featuredIndex = 0;
let draft = null;
let dirty = false;
let idea = '';
let busy = null;
let route = '';
let homeAction = '';
let eqActive = false;
let localServerReady = false;
let localServerModel = '';
let revealKey = false;
let timer;

const defaultAiConfig = () => ({
  provider: 'gemini',
  geminiKey: '',
  geminiModel: 'gemini-2.5-flash',
  openaiUrl: 'https://api.openai.com/v1/chat/completions',
  openaiKey: '',
  openaiModel: 'gpt-4o-mini',
  rememberKey: true
});

function loadAiConfig() {
  try {
    const raw = localStorage.getItem(aiConfigKey);
    if (!raw) return defaultAiConfig();
    const parsed = JSON.parse(raw);
    return { ...defaultAiConfig(), ...parsed };
  } catch {
    return defaultAiConfig();
  }
}

let aiConfig = loadAiConfig();
let aiConfigOpen = !((aiConfig.provider === 'gemini' && aiConfig.geminiKey) || (aiConfig.provider === 'openai' && aiConfig.openaiKey));

function persistAiConfig() {
  try {
    const toStore = aiConfig.rememberKey
      ? aiConfig
      : { ...aiConfig, geminiKey: '', openaiKey: '' };
    localStorage.setItem(aiConfigKey, JSON.stringify(toStore));
  } catch {
    // Ignore storage quota issues for config
  }
  updateNodeBadge();
}

function notify(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove('on'), 3200);
}

function readLibrary() {
  const raw = localStorage.getItem(key);
  if (raw === null) {
    const t = Date.now();
    const initial = Lore.examples.map((c, i) => Lore.normalize({ ...c, sample: true, updated: t - i }));
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  const values = JSON.parse(raw);
  if (!Array.isArray(values)) throw Error();
  return values.map((c) => Lore.normalize(c));
}

try {
  cards = readLibrary();
} catch {
  storageFault = true;
}

function changeLibrary(fn) {
  if (storageFault) {
    notify('角色庫無法讀取，請檢查瀏覽器儲存空間。');
    return false;
  }
  try {
    const next = fn(readLibrary());
    localStorage.setItem(key, JSON.stringify(next));
    cards = next;
    return true;
  } catch (e) {
    notify(e.message === 'missing' ? '這張角色卡已從另一個分頁移除。' : '儲存失敗，請檢查瀏覽器空間或匯出 JSON。');
    return false;
  }
}

window.addEventListener('storage', (e) => {
  if (e.key !== key) return;
  try {
    cards = readLibrary();
    if (route === '#home') drawHome();
  } catch {
    storageFault = true;
  }
});

const tags = (c) => c.tags.split(/[,，、\n]+/).map((t) => t.trim()).filter(Boolean);

function portrait(c) {
  if (c.image || c.portrait) return `<img alt="" src="${esc(c.image || 'assets/' + c.portrait + '.webp')}">`;
  return `<div class="initial">${esc((c.name || 'L').slice(0, 1))}</div>`;
}

function cardCode(c, idx = 0) {
  const num = String(idx + 1).padStart(2, '0');
  const code = (c.alias || 'UNKN').toUpperCase().slice(0, 10);
  return `LC-${num} // ${code}`;
}

function bloomFor(c) {
  const tones = {
    surveyor: 'rgba(158, 216, 230, 0.13)',
    mechanic: 'rgba(217, 195, 158, 0.14)',
    radio: 'rgba(164, 196, 188, 0.14)'
  };
  if (c?.portrait && tones[c.portrait]) return tones[c.portrait];
  if (c?.mode === 'big') return 'rgba(217, 195, 158, 0.12)';
  return 'rgba(158, 216, 230, 0.11)';
}

function setBloom(c) {
  const el = $('#bgBloom');
  if (el) el.style.setProperty('--bloom-color', bloomFor(c));
}

function setTelemetry(c) {
  const el = $('#telemetryText');
  if (!el) return;
  if (!c) {
    el.textContent = 'STANDBY // LOCAL ARCHIVE';
    el.dataset.id = '';
    return;
  }
  const label = `${(c.alias || 'DOSSIER').toUpperCase()} · ${c.name || 'UNNAMED'}`;
  el.dataset.id = c.id || '';
  scrambleText(el, label);
}

/* MSR-style cipher scramble reveal */
function scrambleText(el, target) {
  if (!el) return;
  const prev = scrambleMap.get(el);
  if (prev) cancelAnimationFrame(prev);
  if (reducedMotion.matches || !target) {
    el.textContent = target;
    return;
  }
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/:-';
  const len = target.length;
  let frame = 0;
  const total = 14;
  const step = () => {
    frame++;
    const locked = Math.floor((frame / total) * len);
    let out = '';
    for (let i = 0; i < len; i++) {
      if (i < locked || target[i] === ' ') out += target[i];
      else out += glyphs[(frame * 7 + i * 13) % glyphs.length];
    }
    el.textContent = out;
    if (frame < total) {
      scrambleMap.set(el, requestAnimationFrame(step));
    } else {
      el.textContent = target;
      scrambleMap.delete(el);
    }
  };
  scrambleMap.set(el, requestAnimationFrame(step));
}

/* Live 5-Axis Psyche Radar SVG */
function psycheRadar(c) {
  const values = Array.isArray(c?.big) && c.big.length === 5 ? c.big : [50, 50, 50, 50, 50];
  const labels = ['OPEN', 'CONSC', 'EXTRA', 'AGREE', 'NEURO'];
  const cx = 110;
  const cy = 104;
  const maxR = 68;
  const pt = (i, r) => {
    const a = (-Math.PI / 2) + (i * Math.PI * 2) / 5;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const rings = [0.33, 0.66, 1].map((scale) => {
    const pts = labels.map((_, i) => pt(i, maxR * scale).map((n) => n.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.11)" stroke-width="1"/>`;
  }).join('');
  const axes = labels.map((lbl, i) => {
    const [x, y] = pt(i, maxR);
    const [lx, ly] = pt(i, maxR + 17);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#8a909a" font-family="JetBrains Mono, Consolas, monospace" font-size="9" letter-spacing="1">${lbl}</text>`;
  }).join('');
  const dataPts = values.map((v, i) => pt(i, Math.max(10, (v / 100) * maxR)));
  const poly = dataPts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
  const dots = dataPts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="#9ed8e6"/>`).join('');

  return `<svg class="radar-svg" viewBox="0 0 220 208" aria-label="人格五維雷達圖">
    ${rings}${axes}
    <polygon points="${poly}" fill="rgba(158, 216, 230, 0.16)" stroke="#9ed8e6" stroke-width="1.5"/>
    ${dots}
  </svg>`;
}

/* MSR Top Header Equalizer Canvas */
function initHudEqualizer() {
  const canvas = $('#hudEq');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const bars = 42;
  let phase = 0;

  const draw = () => {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const active = Boolean(busy) || eqActive || dossierDialog.open;
    const step = w / bars;

    for (let i = 0; i < bars; i++) {
      const taper = 1 - (i / bars) * 0.72;
      const wave = active
        ? (0.35 + 0.65 * Math.abs(Math.sin(phase * 0.11 + i * 0.42) * Math.cos(phase * 0.06 + i * 0.19)))
        : 0.12;
      const barH = active ? Math.max(2, wave * (h - 4) * taper) : 2;
      const x = i * step + 1;
      const y = (h - barH) / 2;

      if (active) {
        ctx.fillStyle = i < 14 ? 'rgba(158, 216, 230, 0.92)' : 'rgba(212, 216, 221, 0.65)';
      } else {
        ctx.fillStyle = 'rgba(212, 216, 221, 0.42)';
      }
      ctx.beginPath();
      ctx.roundRect(x, y, 2, barH, 1);
      ctx.fill();
    }

    if (!reducedMotion.matches) {
      phase++;
      requestAnimationFrame(draw);
    }
  };
  draw();
}

function aiStatusSummary() {
  if (aiConfig.provider === 'gemini') {
    const ready = Boolean(aiConfig.geminiKey.trim());
    return {
      ready,
      short: ready ? `GEMINI · ${aiConfig.geminiModel || 'gemini-2.5-flash'}` : 'GEMINI · 未填金鑰',
      badge: ready ? 'GEMINI READY' : 'KEY REQUIRED'
    };
  }
  if (aiConfig.provider === 'openai') {
    const ready = Boolean(aiConfig.openaiKey.trim() && aiConfig.openaiUrl.trim());
    return {
      ready,
      short: ready ? `CUSTOM · ${aiConfig.openaiModel || 'API'}` : 'CUSTOM API · 未填金鑰',
      badge: ready ? 'API READY' : 'KEY REQUIRED'
    };
  }
  return {
    ready: localServerReady,
    short: localServerReady ? `LOCAL · ${localServerModel || 'OLLAMA'}` : 'LOCAL /API',
    badge: localServerReady ? 'LOCAL READY' : 'LOCAL /API'
  };
}

function updateNodeBadge() {
  const el = $('#localStatus');
  if (!el) return;
  const info = aiStatusSummary();
  el.classList.toggle('ready', info.ready);
  el.querySelector('span').textContent = info.short;
  document.querySelectorAll('.ai-badge[data-live-badge]').forEach((b) => {
    b.classList.toggle('ok', info.ready);
    b.textContent = info.badge;
  });
}

async function checkNodeStatus() {
  updateNodeBadge();
  if (location.protocol === 'file:') return;
  try {
    const r = await fetch('/api/status', { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return;
    const data = await r.json();
    localServerReady = Boolean(data.ready);
    localServerModel = data.model || '';
    updateNodeBadge();
  } catch {
    // Pure static host without /api/status is expected online
  }
}

function renderAiConfigBody() {
  const p = aiConfig.provider;
  const modelChips = p === 'gemini'
    ? ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']
    : ['gpt-4o-mini', 'gpt-4o', 'deepseek-chat'];

  return `
    <div class="provider-tabs" role="group" aria-label="AI 供應商">
      <button type="button" data-provider="gemini" aria-pressed="${p === 'gemini'}">Google Gemini（預設）</button>
      <button type="button" data-provider="openai" aria-pressed="${p === 'openai'}">OpenAI 相容</button>
      <button type="button" data-provider="local" aria-pressed="${p === 'local'}">本機 / 代理端點</button>
    </div>

    ${p === 'gemini' ? `
      <label class="field">
        <span>_GEMINI_API_KEY // Google AI Studio 金鑰</span>
        <div class="api-key-row">
          <input id="cfgGeminiKey" type="${revealKey ? 'text' : 'password'}" autocomplete="off" spellcheck="false" value="${esc(aiConfig.geminiKey)}" placeholder="AIzaSy...">
          <button type="button" class="api-mini-btn" data-act="toggleReveal">${revealKey ? '隱藏' : '顯示'}</button>
          <button type="button" class="api-mini-btn" data-act="clearKey">清除</button>
        </div>
      </label>
      <label class="field">
        <span>_MODEL // Gemini 模型名稱</span>
        <input id="cfgGeminiModel" type="text" value="${esc(aiConfig.geminiModel)}" placeholder="gemini-2.5-flash">
        <div class="model-chips">
          ${modelChips.map((m) => `<button type="button" data-model-chip="${m}" class="${aiConfig.geminiModel === m ? 'active' : ''}">${m}</button>`).join('')}
        </div>
      </label>
      <label class="api-check">
        <input type="checkbox" id="cfgRememberKey" ${aiConfig.rememberKey ? 'checked' : ''}>
        <span>記住金鑰於此瀏覽器（取消勾選則僅於本次分頁期間有效）</span>
      </label>
      <p class="api-note">金鑰只保存在您的瀏覽器中，不會經由第三方中轉。可至 <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> 取得 Gemini API Key。</p>
    ` : p === 'openai' ? `
      <label class="field">
        <span>_ENDPOINT // Chat Completions URL</span>
        <input id="cfgOpenaiUrl" type="url" value="${esc(aiConfig.openaiUrl)}" placeholder="https://api.openai.com/v1/chat/completions">
      </label>
      <label class="field">
        <span>_API_KEY // Bearer Token</span>
        <div class="api-key-row">
          <input id="cfgOpenaiKey" type="${revealKey ? 'text' : 'password'}" autocomplete="off" spellcheck="false" value="${esc(aiConfig.openaiKey)}" placeholder="sk-...">
          <button type="button" class="api-mini-btn" data-act="toggleReveal">${revealKey ? '隱藏' : '顯示'}</button>
          <button type="button" class="api-mini-btn" data-act="clearKey">清除</button>
        </div>
      </label>
      <label class="field">
        <span>_MODEL // 模型名稱</span>
        <input id="cfgOpenaiModel" type="text" value="${esc(aiConfig.openaiModel)}" placeholder="gpt-4o-mini">
        <div class="model-chips">
          ${modelChips.map((m) => `<button type="button" data-model-chip="${m}" class="${aiConfig.openaiModel === m ? 'active' : ''}">${m}</button>`).join('')}
        </div>
      </label>
      <label class="api-check">
        <input type="checkbox" id="cfgRememberKey" ${aiConfig.rememberKey ? 'checked' : ''}>
        <span>記住金鑰於此瀏覽器</span>
      </label>
      <p class="api-note">支援所有相容 OpenAI `/v1/chat/completions` 格式且允許瀏覽器 CORS 的端點（或您自架的 Cloudflare Workers 代理）。</p>
    ` : `
      <p class="api-note">此模式會向同網域的 <code>POST /api/generate</code> 發送請求。適用於本機執行 <code>node server.cjs</code>（連接 Ollama）或自行部署 Serverless Proxy 的環境。</p>
    `}
  `;
}

function renderInlineAiConfig() {
  const info = aiStatusSummary();
  return `
    <div class="ai-config ${aiConfigOpen ? 'open' : ''}" id="aiConfigBox">
      <div class="ai-config-head">
        <div class="ai-config-title">
          <span class="ai-config-label">API CONFIG // 模型與金鑰設定</span>
          <span class="ai-badge ${info.ready ? 'ok' : ''}" data-live-badge>${esc(info.badge)}</span>
        </div>
        <button type="button" class="ai-toggle-btn" data-act="toggleAiConfig">${aiConfigOpen ? '收合設定' : '設定 API'}</button>
      </div>
      ${aiConfigOpen ? `<div class="ai-config-body">${renderAiConfigBody()}</div>` : ''}
    </div>
  `;
}

function openApiModal() {
  modal(
    'API CONFIG // 模型與金鑰設定',
    `<p class="help">預設使用 Google Gemini API 直接從瀏覽器產生角色草稿，部署到靜態網站也能立即使用。</p>
    <div id="apiModalMount" class="ai-config-body" style="padding:0">${renderAiConfigBody()}</div>
    <div class="modalactions">
      <button type="button" class="btn primary" data-act="close">完成設定</button>
    </div>`
  );
}

function refreshAiMounts() {
  const inline = $('#aiConfigMount');
  if (inline) inline.innerHTML = renderInlineAiConfig();
  const modalMount = $('#apiModalMount');
  if (modalMount && dialog.open) modalMount.innerHTML = renderAiConfigBody();
  updateNodeBadge();
}

function modal(title, body) {
  box.innerHTML = `<header class="modalhead"><h2 id="modalTitle">${esc(title)}</h2><button class="square" data-act="close" aria-label="關閉">${icon('close')}</button></header>${body}`;
  dialog.setAttribute('aria-labelledby', 'modalTitle');
  if (!dialog.open) dialog.showModal();
}

function openDossier(id) {
  const idx = cards.findIndex((x) => x.id === id);
  const c = cards[idx];
  if (!c) return;
  homeAction = c.id;
  setBloom(c);
  setTelemetry(c);

  const specRows = [
    ['英文代號 // ALIAS', c.alias || '—'],
    ['職業定位 // ROLE', c.role || '—'],
    ['公開身分 // IDENTITY', c.identity || '—'],
    ['年齡與種族 // BIO', [c.age ? `${c.age} 歲` : '', c.species].filter(Boolean).join(' · ') || '—'],
    ['所屬世界 // WORLD', c.world || '—'],
    ['人格模式 // PSYCHE', c.mode === 'big' ? 'BIG FIVE 大五人格' : `MBTI · ${c.mbti}`]
  ];

  dossierBox.innerHTML = `
    <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
    <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
    <div class="dossier-shell">
      <div class="dossier-topbar">
        <span class="dossier-id">${esc(cardCode(c, idx))} // ARCHIVE DOSSIER</span>
        <button class="square" data-act="closeDossier" aria-label="關閉檔案檢視">${icon('close')}</button>
      </div>
      <div class="dossier-layout">
        <div class="dossier-art-wrap">
          <div class="dossier-art">
            ${portrait(c)}
            <span class="type">${c.mode === 'mbti' ? esc(c.mbti) : 'BIG FIVE'}</span>
            ${c.sample ? '<small class="sample">SAMPLE</small>' : ''}
          </div>
          <div class="dossier-stats-box">
            <div class="dossier-stats-head"><span>PSYCHE MATRIX</span><span>${c.mode === 'big' ? 'BIG FIVE' : esc(c.mbti)}</span></div>
            ${psycheRadar(c)}
          </div>
        </div>
        <div>
          <div class="dossier-title-row">
            <h2 class="dossier-title" id="dossierTitle">${esc(c.name)}</h2>
            <span class="alias">${esc(c.alias || 'PERSONA')}</span>
          </div>
          <p class="dossier-subtitle">${esc(c.role || '未設定職業')} · ${esc(c.world || '未知象限')}</p>
          ${waveDivider()}
          <div class="dossier-specs">
            ${specRows.map(([k, v]) => `<div class="spec-item"><span>${esc(k)}</span>${esc(v)}</div>`).join('')}
          </div>
          ${c.example ? `<blockquote class="dossier-quote">「${esc(c.example)}」</blockquote>` : ''}
          ${c.background ? `<div class="dossier-block"><h4>_BACKGROUND // 角色背景</h4><p>${esc(c.background)}</p></div>` : ''}
          ${c.relations ? `<div class="dossier-block"><h4>_RELATIONS // 社會關係</h4><p>${esc(c.relations)}</p></div>` : ''}
          ${c.goal ? `<div class="dossier-block"><h4>_GOAL // 目標與矛盾</h4><p>${esc(c.goal)}</p></div>` : ''}
          ${c.voice ? `<div class="dossier-block"><h4>_VOICE // 說話方式</h4><p>${esc(c.voice)}</p></div>` : ''}
          ${tags(c).length ? `<div class="tags">${tags(c).map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
          <div class="dossier-actions">
            <a class="btn primary" href="#edit/${encodeURIComponent(c.id)}" data-act="closeDossier">${icon('edit')}編輯檔案</a>
            <button class="btn" data-act="shareFromDossier" data-id="${esc(c.id)}">${icon('share')}分享與匯出</button>
            <button class="btn ghost" data-act="closeDossier">返回列表</button>
          </div>
        </div>
      </div>
    </div>
  `;

  dossierDialog.setAttribute('aria-labelledby', 'dossierTitle');
  if (!dossierDialog.open) dossierDialog.showModal();
  scrambleText($('#dossierTitle'), c.name);
}

function featuredCard() {
  if (!cards.length) return null;
  if (featuredIndex >= cards.length) featuredIndex = 0;
  return cards[featuredIndex];
}

function renderHeroMonitor() {
  const c = featuredCard();
  if (!c) {
    return `<div class="hero-monitor">
      <div class="hero-backdrop-text" aria-hidden="true">PERSONA ARCHIVE</div>
      <div class="monitor-card corner-frame">
        <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
        <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
        <div class="monitor-media"><div class="initial">LC</div></div>
        <div class="monitor-info">
          <div class="monitor-meta"><span class="monitor-code">LC-00 // EMPTY</span><span>ARCHIVE</span></div>
          <h3 class="monitor-name">等待建檔</h3>
          <p class="monitor-role">建立第一份角色檔案或匯入 JSON</p>
          <div class="slash-rule"></div>
        </div>
      </div>
    </div>`;
  }

  return `<div class="hero-monitor">
    <div class="hero-backdrop-text" aria-hidden="true">${esc((c.alias || 'PERSONA').toUpperCase())} // ARCHIVE</div>
    <div class="monitor-card corner-frame" data-act="inspect" data-id="${esc(c.id)}" role="button" tabindex="0" aria-label="檢視精選角色 ${esc(c.name)}">
      <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
      <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
      <div class="monitor-media">${portrait(c)}</div>
      <div class="monitor-info">
        <div>
          <div class="monitor-meta">
            <span class="monitor-code">${esc(cardCode(c, featuredIndex))}</span>
            <span>${c.mode === 'mbti' ? esc(c.mbti) : 'BIG FIVE'}</span>
          </div>
          <h3 class="monitor-name" id="heroMonitorName">${esc(c.name)}</h3>
          <p class="monitor-role">${esc(c.role || '未設定職業')}</p>
          <p class="monitor-quote">${esc(c.example ? `「${c.example}」` : c.background || '點擊開啟完整角色檔案與人格矩陣。')}</p>
        </div>
        <div class="monitor-foot">
          <div class="monitor-dots" aria-label="切換焦點檔案">
            ${cards.slice(0, 6).map((item, i) => `<button type="button" data-focus="${i}" class="${i === featuredIndex ? 'active' : ''}" aria-label="焦點檔案 ${esc(item.name)}"></button>`).join('')}
          </div>
          <span class="alias">INSPECT &gt;&gt;&gt;</span>
        </div>
      </div>
    </div>
  </div>`;
}

function drawHome() {
  const fc = featuredCard();
  setBloom(fc);
  setTelemetry(fc);

  main.innerHTML = `
    <section class="hero">
      <div class="hero-in">
        <div class="hero-copy">
          <p class="hero-kicker">WELCOME TO // TACTICAL PERSONA TERMINAL</p>
          <div class="hero-lockup">
            <svg class="hero-stencil" viewBox="0 0 84 32" aria-hidden="true">
              <polygon points="4,28 13,4 22,4 13,28" fill="#d4d8dd"/>
              <polygon points="18,28 24,13 33,13 27,28" fill="#d4d8dd" opacity="0.86"/>
              <polygon points="35,28 44,4 58,4 55,11 49,11 45,21 53,21 50,28" fill="#d4d8dd"/>
              <polygon points="56,28 63,11 78,11 75,18 68,18 66,22 74,22 71,28" fill="#d4d8dd" opacity="0.7"/>
            </svg>
            <span class="hero-wordmark">LORECARD</span>
          </div>
          <h1 class="hero-title">角色檔案庫</h1>
          <p class="hero-sub">一個已知或未知的人格座標</p>

          <label class="pill-search hero-search">
            <input id="heroSearch" type="search" value="${esc(query)}" placeholder="a world familiarly unknown · 搜尋代號、角色或標籤" aria-label="搜尋角色檔案">
            ${icon('search')}
          </label>

          <div class="actions">
            <a href="#new" class="btn msr-play"><span class="eq-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>建立新檔案</a>
            <button type="button" class="btn ghost" data-act="import">${icon('upload')}匯入 JSON</button>
          </div>
        </div>

        <div id="heroMonitorSlot">${renderHeroMonitor()}</div>

        <div class="hero-chrome">
          <span class="hero-watermark">A R C H I V E &nbsp; O F &nbsp; U N T O L D &nbsp; P E R S O N A S</span>
          <a href="#collectionSection" class="scroll-cue">SCROLL &gt;&gt;&gt;</a>
        </div>
      </div>
    </section>

    <section class="collection" id="collectionSection">
      <div class="librarybar">
        <div class="titleline">
          ${archiveIcon()}
          <h2>檔案陳列</h2>
          <span class="count" id="archiveCount">${String(cards.length).padStart(2, '0')} FILES</span>
        </div>
        <div class="controls">
          <div class="mode-tabs" role="group" aria-label="人格模式篩選">
            <button type="button" data-filter="all" aria-pressed="${modeFilter === 'all'}">ALL</button>
            <button type="button" data-filter="mbti" aria-pressed="${modeFilter === 'mbti'}">MBTI</button>
            <button type="button" data-filter="big" aria-pressed="${modeFilter === 'big'}">BIG FIVE</button>
          </div>
          <label class="pill-search">
            <input id="search" type="search" value="${esc(query)}" placeholder="搜尋檔案..." aria-label="搜尋角色或標籤">
            ${icon('search')}
          </label>
          <label class="sort">
            ${icon('sort')}
            <select id="order" aria-label="角色排序">
              <option value="recent">最近編輯</option>
              <option value="name">依名稱</option>
            </select>
          </label>
        </div>
      </div>
      <div class="slash-rule collection-rule" aria-hidden="true"></div>
      <div id="grid" class="grid"></div>
    </section>
  `;

  $('#order').value = order;
  renderGrid();
  if (fc) scrambleText($('#heroMonitorName'), fc.name);
}

function renderGrid() {
  const q = query.trim().toLowerCase();
  const filtered = cards
    .filter((c) => modeFilter === 'all' || c.mode === modeFilter)
    .filter((c) => !q || [c.name, c.role, c.alias, c.tags, c.world].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (order === 'name' ? a.name.localeCompare(b.name, 'zh-Hant') : b.updated - a.updated));

  const countEl = $('#archiveCount');
  if (countEl) countEl.textContent = `${String(filtered.length).padStart(2, '0')} FILES`;

  $('#grid').innerHTML = filtered.map((c, idx) => `
    <article class="card" data-id="${esc(c.id)}">
      <button type="button" class="visual" data-act="inspect" data-id="${esc(c.id)}" aria-label="檢視 ${esc(c.name)} 的完整檔案">
        ${portrait(c)}
        <span class="visual-code">${esc(cardCode(c, idx))}</span>
        <span class="type">${c.mode === 'mbti' ? esc(c.mbti) : 'BIG FIVE'}</span>
        ${c.sample ? '<small class="sample">SAMPLE</small>' : ''}
      </button>
      <div class="cardbody">
        <span class="card-kicker">_WORLD : ${esc(c.world || 'UNSPECIFIED')}</span>
        <div class="namerow">
          <button type="button" class="cardname" data-act="inspect" data-id="${esc(c.id)}">${esc(c.name)}</button>
          <span class="alias" lang="en">${esc(c.alias || 'NO-ALIAS')}</span>
        </div>
        <p class="role">${esc(c.role || '未設定職業')}</p>
        <div class="tags">${tags(c).slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join('')}</div>
      </div>
      <div class="cardfoot">
        <div class="cardfoot-actions">
          <a href="#edit/${encodeURIComponent(c.id)}">${icon('edit')}編輯</a>
          <button type="button" data-act="share">${icon('share')}分享</button>
        </div>
        <button type="button" class="square" data-act="menu" aria-label="${esc(c.name)} 的更多操作">${icon('more')}</button>
      </div>
    </article>
  `).join('') || `
    <div class="empty">
      <h3>${storageFault ? '無法讀取此瀏覽器的角色庫' : (query || modeFilter !== 'all') ? '找不到符合條件的檔案' : '角色檔案庫尚無資料'}</h3>
      <p>${storageFault ? '請確認瀏覽器允許本機儲存。' : (query || modeFilter !== 'all') ? '試著清除搜尋關鍵字或切換模式篩選。' : '從一個角色構想開始，或匯入現有的 Lorecard JSON 檔案。'}</p>
      ${!query && modeFilter === 'all' && !storageFault ? '<a href="#new" class="btn primary">建立第一份角色檔案</a>' : ''}
    </div>
  `;
}

function field(k, wide = false, multiline = false) {
  const placeholders = {
    name: '角色如何稱呼？',
    alias: '例如：MIST / ROOK',
    role: '例如：遺址測繪員',
    identity: '例如：舊港測繪隊前成員',
    age: '例如：27',
    species: '例如：人類',
    world: '時代、地點與世界規則',
    background: '哪些經歷塑造了這個人？',
    relations: '與其他人物或組織的關係',
    goal: '核心目標與內在矛盾',
    voice: '語氣、慣用詞、停頓與節奏',
    example: '一句能代表此人聲線的台詞',
    tags: '以頓號或逗號分隔',
    traits: '例如：做決定前會先核對記錄'
  };
  return `<label class="field ${wide ? 'wide' : ''}">
    <span>${Lore.fields[k]}${k === 'name' ? '<em>REQUIRED</em>' : ''}</span>
    ${multiline
      ? `<textarea name="${k}" maxlength="6000" rows="3" placeholder="${esc(placeholders[k] || '')}">${esc(draft[k])}</textarea>`
      : `<input name="${k}" maxlength="${k === 'name' ? 100 : 6000}" value="${esc(draft[k])}" ${k === 'name' ? 'required' : ''} placeholder="${esc(placeholders[k] || '')}">`
    }
  </label>`;
}

function persona() {
  const advanced = draft.mode === 'big';
  return `
    <div class="switcher" role="group" aria-label="人格模式">
      <button type="button" data-mode="mbti" aria-pressed="${!advanced}">基本 · MBTI</button>
      <button type="button" data-mode="big" aria-pressed="${advanced}">進階 · 大五人格</button>
    </div>
    <p class="hint">編譯提示詞時，將採用目前啟用的人格模式（兩組調整會輔助同步方向）。</p>
    ${advanced
      ? Lore.dimensions.map(([l, low, high], i) => `
          <label class="slider">
            <span>${l}<output>${draft.big[i]}</output></span>
            <input type="range" data-slider="${i}" value="${draft.big[i]}" min="0" max="100">
            <small>${low} ／ ${high}</small>
          </label>
        `).join('')
      : Lore.pairs.map((pair, i) => `
          <div class="pref">
            <span>${['注意力傾向', '訊息獲取', '決策傾向', '生活態度'][i]}</span>
            <div>
              ${pair.map((v) => `<button type="button" data-pref="${v[0]}" data-index="${i}" aria-pressed="${draft.mbti[i] === v[0]}">${v[0]}　${v[1]}</button>`).join('')}
            </div>
          </div>
        `).join('')
    }
  `;
}

function preview() {
  const p = $('#preview');
  if (!p || !draft) return;
  setBloom(draft);
  setTelemetry(draft);

  p.innerHTML = `
    <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
    <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
    <div class="miniart">
      ${portrait(draft)}
      <span class="type">${draft.mode === 'big' ? 'BIG FIVE' : esc(draft.mbti)}</span>
    </div>
    <div class="previewbody">
      <span class="alias">${esc(draft.alias || 'LORECARD')}</span>
      <h3>${esc(draft.name || '未命名角色')}</h3>
      <p>${esc(draft.role || '角色預覽終端')}</p>
      <div class="tags">
        <span>${draft.mode === 'big' ? 'Big Five' : esc(draft.mbti)}</span>
        ${tags(draft).slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join('')}
      </div>
      <div class="radar-wrap">
        <div class="radar-label"><span>PSYCHE SIGNATURE</span><span>${draft.mode === 'big' ? '5-AXIS' : esc(draft.mbti)}</span></div>
        ${psycheRadar(draft)}
      </div>
      <button type="button" class="btn full" data-act="preview">${icon('file')}預覽提示詞</button>
    </div>
  `;
}

function drawEditor() {
  main.innerHTML = `
    <div class="editor">
      <a class="back" href="#home">${icon('back')}RETURN TO ARCHIVE // 檔案陳列</a>
      <div class="edithead">
        <div>
          <p class="edithead-kicker">${route === '#new' ? 'NEW DOSSIER // 建立角色終端' : 'EDIT DOSSIER // 編輯角色檔案'}</p>
          <h1>${route === '#new' ? '建立角色檔案' : esc(draft.name || '編輯角色')}</h1>
        </div>
        <button type="button" class="btn primary" data-act="save">${icon('check')}儲存檔案</button>
      </div>

      <div class="editgrid">
        <div class="sections">
          ${route === '#new' ? `
            <section class="ai corner-frame">
              <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
              <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
              <h2><span class="sec-code">AI</span>AI 輔助起草</h2>
              <label class="field">
                <span>_CONCEPT // 角色構想</span>
                <textarea id="idea" rows="3" maxlength="4000" placeholder="例如：在海霧中守燈的前領航員，習慣用氣象術語安慰人。">${esc(idea)}</textarea>
              </label>
              <div class="ai-actions">
                <button type="button" class="btn primary" data-act="generate">${icon('spark')}產生角色草稿</button>
                <button type="button" class="linkbtn" data-act="import">${icon('upload')}匯入 JSON</button>
              </div>
              <div id="aiConfigMount">${renderInlineAiConfig()}</div>
              <p id="aiStatus" role="status" class="hint">${aiConfig.provider === 'local' && location.protocol === 'file:' ? '若要使用本機 Ollama 模式，請透過「啟動 Lorecard.cmd」開啟；或切換為 Google Gemini API 即可線上使用。' : '輸入角色構想後即可透過上方設定的 AI API 生成草稿，也可直接手動填寫下方欄位。'}</p>
            </section>
          ` : ''}

          <section>
            <h2><span class="sec-code">01</span>角色身分與世界</h2>
            <div class="formgrid">
              ${['name', 'alias', 'role', 'identity', 'age', 'species'].map((k) => field(k)).join('')}
              ${field('world', true)}
              <label class="field wide">
                <span>_PORTRAIT // 上傳自訂頭像（JPG / PNG / WebP）</span>
                <input type="file" id="avatar" accept="image/png,image/jpeg,image/webp">
              </label>
            </div>
          </section>

          <section>
            <h2><span class="sec-code">02</span>背景與動機</h2>
            <div class="formgrid">${['background', 'relations', 'goal'].map((k) => field(k, true, true)).join('')}</div>
          </section>

          <section>
            <h2><span class="sec-code">03</span>人格矩陣</h2>
            <div id="persona">${persona()}</div>
          </section>

          <section>
            <h2><span class="sec-code">04</span>特質與聲線表達</h2>
            <div class="formgrid">
              ${field('traits', true)}
              ${field('tags', true)}
              ${field('voice', true, true)}
              ${field('example', true, true)}
            </div>
          </section>

          <div class="actions savebottom">
            <button type="button" class="btn primary" data-act="save">${icon('check')}儲存檔案</button>
            <a class="btn ghost" href="#home">返回檔案陳列</a>
          </div>
        </div>

        <aside><div id="preview" class="corner-frame"></div></aside>
      </div>
    </div>
  `;
  preview();
}

function stopAI() {
  if (busy) busy.abort();
  busy = null;
}

function navigate() {
  const next = location.hash || '#home';
  if (next === route) return;
  if (dirty && !confirm('放棄這張角色卡尚未儲存的修改？')) {
    history.replaceState(null, '', route);
    return;
  }
  stopAI();
  dirty = false;
  idea = '';
  if (dialog.open) dialog.close();
  if (dossierDialog.open) dossierDialog.close();

  route = next;
  draft = null;

  if (next === '#new') {
    draft = Lore.empty();
    drawEditor();
  } else if (next.startsWith('#edit/')) {
    const c = cards.find((item) => encodeURIComponent(item.id) === next.slice(6));
    if (c) {
      draft = structuredClone(c);
      drawEditor();
    } else {
      location.replace('#home');
      return;
    }
  } else {
    route = '#home';
    drawHome();
  }

  $('#homeNav').classList.toggle('active', route === '#home');
  $('#newNav').classList.toggle('active', route !== '#home');
  document.title = (route === '#home' ? '檔案陳列' : route === '#new' ? '建立檔案' : '編輯檔案') + '｜LORECARD';
  scrollTo(0, 0);
  if (document.activeElement !== document.body) main.focus({ preventScroll: true });
}

function share(c, previewOnly = false) {
  homeAction = c.id;
  modal(
    previewOnly ? 'PROMPT PREVIEW // 提示詞預覽' : `EXPORT & SHARE // ${c.name}`,
    `<p class="help">複製下方結構化提示詞，貼入 AI 對話即可開始角色扮演；或匯出第 1 版 Lorecard JSON 備份。</p>
    <textarea id="prompt" readonly rows="11" aria-label="結構化角色提示詞">${esc(Lore.prompt(c))}</textarea>
    <div class="modalactions">
      <button type="button" class="btn primary" data-act="copy">${icon('copy')}複製提示詞</button>
      <button type="button" class="btn ghost" data-act="export">${icon('file')}匯出 JSON</button>
    </div>`
  );
}

function openImport() {
  modal(
    'IMPORT DOSSIER // 匯入角色',
    `<p class="help">選取 Lorecard 匯出的 JSON 檔，或直接貼上內容。載入後可先預覽編輯再儲存。</p>
    <label class="field"><span>_FILE // 角色 JSON 檔</span><input type="file" accept=".json,application/json" id="jsonfile"></label>
    <label class="field"><span>_PAYLOAD // JSON 內容</span><textarea id="jsontext" rows="7" placeholder='{ "format": "lorecard", "version": 1, ... }'></textarea></label>
    <p class="error" role="alert" id="importerr"></p>
    <div class="modalactions"><button type="button" class="btn primary" data-act="read">載入檔案</button></div>`
  );
}

function parseAiJson(rawText) {
  const cleaned = String(rawText || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  if (!cleaned) throw Error('AI 未回傳內容，請再試一次。');
  return JSON.parse(cleaned);
}

async function requestAiDraft(userIdea, signal) {
  if (aiConfig.provider === 'gemini') {
    const apiKey = aiConfig.geminiKey.trim();
    const model = (aiConfig.geminiModel || 'gemini-2.5-flash').trim();
    if (!apiKey) {
      aiConfigOpen = true;
      refreshAiMounts();
      $('#cfgGeminiKey')?.focus();
      throw Error('請先在「API CONFIG」填入您的 Google Gemini API Key。');
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: Lore.aiSystemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userIdea }] }],
        generationConfig: {
          temperature: 0.75,
          responseMimeType: 'application/json',
          responseSchema: Lore.geminiSchema
        }
      })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = data?.error?.message || '';
      if (r.status === 400 || r.status === 401 || r.status === 403 || /api key/i.test(msg)) {
        throw Error('Gemini API 金鑰無效或權限不足，請檢查後再試。' + (msg ? `（${msg}）` : ''));
      }
      if (r.status === 429) throw Error('已達 Gemini API 速率或配額上限，請稍後再試。');
      throw Error(msg || `Gemini API 錯誤（HTTP ${r.status}）。`);
    }
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    return Lore.coerceDraft(parseAiJson(text));
  }

  if (aiConfig.provider === 'openai') {
    const url = aiConfig.openaiUrl.trim();
    const apiKey = aiConfig.openaiKey.trim();
    const model = (aiConfig.openaiModel || 'gpt-4o-mini').trim();
    if (!url || !apiKey) {
      aiConfigOpen = true;
      refreshAiMounts();
      $('#cfgOpenaiKey')?.focus();
      throw Error('請先在「API CONFIG」填入端點網址與 API Key。');
    }
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      signal,
      body: JSON.stringify({
        model,
        temperature: 0.75,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: Lore.aiSystemPrompt },
          { role: 'user', content: userIdea }
        ]
      })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(data?.error?.message || `API 請求失敗（HTTP ${r.status}）。`);
    const text = data.choices?.[0]?.message?.content || '';
    return Lore.coerceDraft(parseAiJson(text));
  }

  if (location.protocol === 'file:') {
    throw Error('file:// 模式下無法連線 /api/generate，請改用 Google Gemini API 或執行「啟動 Lorecard.cmd」。');
  }
  const r = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idea: userIdea }),
    signal
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(data.error || `本機服務錯誤（HTTP ${r.status}）。`);
  return Lore.coerceDraft(data.draft);
}

async function generate() {
  if (busy) return;
  if (!idea.trim()) {
    $('#aiStatus').textContent = '請先輸入角色構想。';
    $('#idea').focus();
    return;
  }
  if (aiConfig.provider === 'gemini' && !aiConfig.geminiKey.trim()) {
    aiConfigOpen = true;
    refreshAiMounts();
    $('#aiStatus').textContent = '請先在上方「API CONFIG」填入您的 Google Gemini API Key。';
    $('#cfgGeminiKey')?.focus();
    return;
  }
  if (aiConfig.provider === 'openai' && (!aiConfig.openaiKey.trim() || !aiConfig.openaiUrl.trim())) {
    aiConfigOpen = true;
    refreshAiMounts();
    $('#aiStatus').textContent = '請先在上方「API CONFIG」填入自訂端點網址與 API Key。';
    $('#cfgOpenaiKey')?.focus();
    return;
  }
  if (Object.keys(Lore.fields).some((k) => draft[k]) && !confirm('以新草稿取代編輯器中的角色文字與人格設定？')) return;

  const ctrl = new AbortController();
  busy = ctrl;
  const area = $('.editgrid');
  area.inert = true;
  const label = aiConfig.provider === 'gemini' ? `Gemini (${aiConfig.geminiModel || 'gemini-2.5-flash'})` : aiConfig.provider === 'openai' ? (aiConfig.openaiModel || '自訂模型') : '本機模型';
  $('#aiStatus').textContent = `正在透過 ${label} 編譯角色結構…`;

  const status = document.createElement('div');
  status.className = 'pending';
  status.setAttribute('role', 'status');
  status.innerHTML = `<span>SYNTHESIZING DOSSIER // 正在透過 ${esc(label)} 起草角色…</span><button type="button" class="btn ghost" data-act="cancelAI">取消生成</button>`;
  $('.edithead').after(status);

  try {
    const coerced = await requestAiDraft(idea, ctrl.signal);
    if (busy !== ctrl) return;
    const fresh = Lore.normalize({
      ...coerced,
      id: draft.id,
      mode: draft.mode,
      portrait: draft.portrait,
      image: draft.image
    });
    draft = fresh;
    dirty = true;
    drawEditor();
    $('#aiStatus').textContent = '草稿已載入終端。確認內容與人格模式後，按「儲存檔案」。';
    notify('AI 草稿已載入');
  } catch (e) {
    if (busy === ctrl && $('#aiStatus')) {
      $('#aiStatus').textContent = e.name === 'AbortError' ? '已取消生成。' : (e.message || '生成未完成，請檢查 API 設定或網路連線。');
    }
  } finally {
    area.inert = false;
    status.remove();
    if (busy === ctrl) busy = null;
  }
}

function syncPersonality(mode) {
  if (mode === draft.mode) return;
  draft.mode = mode;
  dirty = true;
  $('#persona').innerHTML = persona();
  preview();
}

function syncPref(i, v) {
  if (draft.mbti[i] === v) return;
  draft.mbti = draft.mbti.slice(0, i) + v + draft.mbti.slice(i + 1);
  const idx = [2, 0, 3, 1][i];
  const higher = 'ENFJ'.includes(v);
  draft.big[idx] = higher ? Math.max(65, draft.big[idx]) : Math.min(35, draft.big[idx]);
  dirty = true;
  $('#persona').innerHTML = persona();
  preview();
  document.querySelector(`[data-pref="${v}"]`)?.focus();
}

async function copyPrompt() {
  const area = $('#prompt');
  try {
    await navigator.clipboard.writeText(area.value);
    const btn = box.querySelector('[data-act=copy]');
    btn.innerHTML = icon('check') + '已複製提示詞';
    btn.setAttribute('aria-live', 'polite');
  } catch {
    area.focus();
    area.select();
    if (document.execCommand('copy')) notify('已複製角色提示詞');
    else notify('已選取提示詞，請按 Ctrl+C 複製。');
  }
}

function save() {
  if (busy) return;
  const name = document.querySelector('input[name=name]');
  if (!draft.name.trim()) {
    name.focus();
    name.setCustomValidity('請輸入角色名稱');
    name.reportValidity();
    name.setCustomValidity('');
    return;
  }
  let c;
  try {
    c = Lore.normalize({ ...draft, name: draft.name.trim(), sample: false, updated: Date.now() });
  } catch (e) {
    notify(e.message);
    return;
  }
  if (changeLibrary((all) => {
    if (route !== '#new' && !all.some((x) => x.id === c.id)) throw Error('missing');
    return [c, ...all.filter((x) => x.id !== c.id)];
  })) {
    dirty = false;
    query = '';
    modeFilter = 'all';
    order = 'recent';
    featuredIndex = 0;
    location.hash = 'home';
    notify('角色檔案已儲存');
  }
}

/* Hover feedback for MSR bloom & header equalizer */
document.addEventListener('pointerover', (e) => {
  const cardEl = e.target.closest('.card, .monitor-card');
  if (cardEl) {
    eqActive = true;
    const id = cardEl.dataset.id;
    const c = cards.find((x) => x.id === id);
    if (c) {
      setBloom(c);
      setTelemetry(c);
    }
  }
});

document.addEventListener('pointerout', (e) => {
  const cardEl = e.target.closest('.card, .monitor-card');
  if (cardEl && !cardEl.contains(e.relatedTarget)) {
    eqActive = false;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'heroSearch') {
    e.preventDefault();
    $('#collectionSection')?.scrollIntoView({ behavior: 'smooth' });
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.monitor-card')) {
    e.preventDefault();
    openDossier(e.target.dataset.id);
  }
});

document.addEventListener('click', async (e) => {
  const focusBtn = e.target.closest('[data-focus]');
  if (focusBtn) {
    e.stopPropagation();
    featuredIndex = Number(focusBtn.dataset.focus);
    const slot = $('#heroMonitorSlot');
    if (slot) {
      slot.innerHTML = renderHeroMonitor();
      const fc = featuredCard();
      setBloom(fc);
      setTelemetry(fc);
      if (fc) scrambleText($('#heroMonitorName'), fc.name);
    }
    return;
  }

  const filterBtn = e.target.closest('[data-filter]');
  if (filterBtn) {
    modeFilter = filterBtn.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.filter === modeFilter));
    });
    renderGrid();
    return;
  }

  const inspectTarget = e.target.closest('[data-act="inspect"]');
  if (inspectTarget) {
    openDossier(inspectTarget.dataset.id);
    return;
  }

  const telBtn = e.target.closest('#hudTelemetry');
  if (telBtn) {
    const id = $('#telemetryText')?.dataset.id;
    if (id && cards.some((x) => x.id === id)) openDossier(id);
    else if (cards.length) openDossier(cards[0].id);
    return;
  }

  const b = e.target.closest('button, a');
  if (!b) return;

  if (b.dataset.act === 'closeDossier') {
    dossierDialog.close();
    return;
  }

  if (b.dataset.provider) {
    aiConfig.provider = b.dataset.provider;
    persistAiConfig();
    refreshAiMounts();
    return;
  }

  if (b.dataset.modelChip) {
    if (aiConfig.provider === 'gemini') aiConfig.geminiModel = b.dataset.modelChip;
    else if (aiConfig.provider === 'openai') aiConfig.openaiModel = b.dataset.modelChip;
    persistAiConfig();
    refreshAiMounts();
    return;
  }

  if (b.dataset.mode) {
    syncPersonality(b.dataset.mode);
    document.querySelector(`[data-mode="${b.dataset.mode}"]`)?.focus();
    return;
  }
  if (b.dataset.pref) {
    syncPref(Number(b.dataset.index), b.dataset.pref);
    return;
  }

  const action = b.dataset.act;
  if (!action) return;

  const id = b.dataset.id || b.closest('[data-id]')?.dataset.id || homeAction;
  const c = cards.find((x) => x.id === id);

  if (action === 'close') { dialog.close(); return; }
  if (action === 'apiSettings') { openApiModal(); return; }
  if (action === 'toggleAiConfig') { aiConfigOpen = !aiConfigOpen; refreshAiMounts(); return; }
  if (action === 'toggleReveal') { revealKey = !revealKey; refreshAiMounts(); return; }
  if (action === 'clearKey') {
    if (aiConfig.provider === 'gemini') aiConfig.geminiKey = '';
    else if (aiConfig.provider === 'openai') aiConfig.openaiKey = '';
    persistAiConfig();
    refreshAiMounts();
    notify('已清除 API 金鑰');
    return;
  }
  if (action === 'save') { save(); return; }
  if (action === 'generate') { await generate(); return; }
  if (action === 'cancelAI') { busy?.abort(); return; }
  if (action === 'import') { openImport(); return; }
  if (action === 'read') {
    try {
      const imported = Lore.imported($('#jsontext').value);
      if (dirty && !confirm('以匯入的角色取代目前草稿？')) return;
      stopAI();
      dirty = false;
      dialog.close();
      history.pushState(null, '', '#new');
      route = '';
      navigate();
      draft = imported;
      dirty = true;
      drawEditor();
      notify('角色已載入，可編輯後儲存');
    } catch (err) {
      $('#importerr').textContent = err.message;
    }
    return;
  }
  if (action === 'copy') { await copyPrompt(); return; }
  if (action === 'preview') { share(draft, true); return; }
  if (action === 'export') {
    const source = draft || c;
    if (!source) return;
    if (!source.name.trim()) { notify('請先填寫角色名稱。'); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(Lore.record(source), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = (source.name.replace(/[^\p{L}\p{N}_-]/gu, '_') || 'lorecard') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (!c) return;
  if (action === 'shareFromDossier') {
    dossierDialog.close();
    share(c);
    return;
  }
  if (action === 'share') { share(c); return; }
  if (action === 'menu') {
    homeAction = c.id;
    modal(
      `${c.name} // OPERATIONS`,
      `<div class="menulist">
        <button type="button" data-act="inspectFromMenu">${icon('eye')}檢視角色檔案</button>
        <a href="#edit/${encodeURIComponent(c.id)}">${icon('edit')}編輯角色</a>
        <button type="button" data-act="duplicate">${icon('copy')}複製角色卡</button>
        <button type="button" data-act="delete" class="danger">${icon('trash')}刪除角色</button>
      </div>`
    );
    return;
  }
  if (action === 'inspectFromMenu') {
    dialog.close();
    openDossier(c.id);
    return;
  }
  if (action === 'duplicate') {
    const d = {
      ...structuredClone(c),
      id: crypto.randomUUID(),
      name: c.name.slice(0, 95) + '（副本）',
      sample: false,
      updated: Date.now()
    };
    if (changeLibrary((all) => [d, ...all])) {
      query = '';
      modeFilter = 'all';
      order = 'recent';
      featuredIndex = 0;
      dialog.close();
      drawHome();
      notify('已建立獨立副本');
    }
    return;
  }
  if (action === 'delete') {
    modal(
      `DELETE // 「${c.name}」`,
      `<p class="help">這張角色卡會從此瀏覽器移除。建議先透過分享視窗匯出 JSON 備份。</p>
      <div class="modalactions">
        <button type="button" class="btn ghost" data-act="close" autofocus>保留檔案</button>
        <button type="button" class="btn destructive" data-act="confirmdelete">確認刪除</button>
      </div>`
    );
    return;
  }
  if (action === 'confirmdelete' && changeLibrary((all) => all.filter((x) => x.id !== id))) {
    dialog.close();
    featuredIndex = 0;
    drawHome();
    notify('角色檔案已刪除');
  }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'cfgGeminiKey') { aiConfig.geminiKey = el.value; persistAiConfig(); return; }
  if (el.id === 'cfgGeminiModel') { aiConfig.geminiModel = el.value; persistAiConfig(); return; }
  if (el.id === 'cfgOpenaiUrl') { aiConfig.openaiUrl = el.value; persistAiConfig(); return; }
  if (el.id === 'cfgOpenaiKey') { aiConfig.openaiKey = el.value; persistAiConfig(); return; }
  if (el.id === 'cfgOpenaiModel') { aiConfig.openaiModel = el.value; persistAiConfig(); return; }
  if (el.id === 'search' || el.id === 'heroSearch') {
    query = el.value;
    if (el.id === 'search' && $('#heroSearch')) $('#heroSearch').value = query;
    if (el.id === 'heroSearch' && $('#search')) $('#search').value = query;
    renderGrid();
    return;
  }
  if (el.id === 'idea') {
    idea = el.value;
    dirty = true;
    return;
  }
  if (el.name && Object.hasOwn(Lore.fields, el.name) && draft) {
    draft[el.name] = el.value;
    dirty = true;
    preview();
    return;
  }
  if (el.hasAttribute('data-slider')) {
    const i = Number(el.dataset.slider);
    const v = Number(el.value);
    draft.big[i] = v;
    el.parentElement.querySelector('output').value = v;
    if (i < 4 && v !== 50) {
      const idx = [1, 3, 0, 2][i];
      const letter = v > 50 ? 'NJEF'[i] : 'SPIT'[i];
      draft.mbti = draft.mbti.slice(0, idx) + letter + draft.mbti.slice(idx + 1);
    }
    dirty = true;
    preview();
  }
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'cfgRememberKey') {
    aiConfig.rememberKey = el.checked;
    persistAiConfig();
    notify(el.checked ? '已啟用瀏覽器記住金鑰' : '已改為僅本次分頁暫存金鑰');
    return;
  }
  if (el.id === 'order') {
    order = el.value;
    renderGrid();
    return;
  }
  const file = el.files?.[0];
  if (!file) return;
  if (el.id === 'jsonfile') {
    try {
      if (file.size > 500000) throw Error('角色檔超過 500 KB。');
      $('#jsontext').value = await file.text();
      $('#importerr').textContent = '';
    } catch (err) {
      $('#importerr').textContent = err.message;
    }
    return;
  }
  if (el.id === 'avatar') {
    const target = draft;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        throw Error('請選擇 10 MB 以下的 JPG、PNG 或 WebP。');
      }
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 420;
      const size = Math.min(bmp.width, bmp.height);
      canvas.getContext('2d').drawImage(bmp, (bmp.width - size) / 2, (bmp.height - size) / 2, size, size, 0, 0, 420, 420);
      bmp.close();
      if (draft === target) {
        draft.image = canvas.toDataURL('image/jpeg', 0.8);
        dirty = true;
        preview();
      }
    } catch (err) {
      notify(err.message);
    }
    el.value = '';
  }
});

/* Click backdrop to close dialogs cleanly */
[dialog, dossierDialog].forEach((d) => {
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
});

window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('hashchange', navigate);

initHudEqualizer();
checkNodeStatus();
navigate();
