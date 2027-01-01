const CALL_TYPES = [
  ['MEDICAL - Medical', 'Medical', 'ems'],
  ['FIRE - Fire', 'Fire', 'fire'],
  ['NOEMERG - No Emergency', 'No emergency', 'other'],
  ['LAWENFORCE - Law Enforcement Support', 'Law enforcement', 'other'],
  ['PUBSERV - Public Service', 'Public service', 'other'],
  ['HAZSIT - Hazardous Situation', 'Hazardous situation', 'other'],
  ['UNCATEGORIZED - Uncategorized', 'Uncategorized', 'other']
];

const numberFormat = new Intl.NumberFormat('en-US');
const ACTIVE911_TAKEOVER_DURATION_MS =
  (window.ACTIVE911_CONFIG?.takeoverMs) ||
  Number(new URLSearchParams(window.location.search).get('takeoverMinutes') || 5) * 60 * 1000;
const ANALYTICS_TAKEOVER_ENABLED =
  new URLSearchParams(window.location.search).get('takeover') === '1';

/* Some station players block storage for pages shown inside another page, and then even reading it throws. */
let lastTakeoverAlertId = '';
try {
  lastTakeoverAlertId = sessionStorage.getItem('lastTakeoverAlertId') || '';
} catch (err) {
  console.warn('Browser storage is blocked:', err.message);
}

const formatCount = (value) => numberFormat.format(Number(value || 0));
const element = (id) => document.getElementById(id);

function renderKpis(totals) {
  const share = (value) => `${Number(value || 0)}% of calls`;
  const tiles = [
    ['Total calls', totals.total, '', ''],
    ['EMS', totals.ems, share(totals.emsPercent), 'ems'],
    ['Fire', totals.fire, share(totals.firePercent), 'fire'],
    ['Other', totals.other, share(totals.otherPercent), 'other']
  ];
  element('kpis').innerHTML = tiles.map(([label, value, detail, tone]) => `
    <article class="card kpi">
      <div class="kpi-label">${tone ? `<i class="swatch ${tone}"></i>` : ''}${label}</div>
      <div class="kpi-value"><strong>${formatCount(value)}</strong><span>${detail}</span></div>
    </article>
  `).join('');
}

function niceStep(max) {
  const rough = Math.max(1, max / 5);
  const power = 10 ** Math.floor(Math.log10(rough));
  return Math.max(1, [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough));
}

/* Stacked columns, one per month. Each part sits on the one below with a small gap. */
function renderMonthly(months) {
  const target = element('monthlyChart');
  if (!months.length) {
    target.innerHTML = emptyMarkup('No monthly calls yet');
    return;
  }

  const width = Math.max(600, Math.round((target.clientWidth / Math.max(1, target.clientHeight)) * 340)) || 1000;
  const [height, left, top, bottom] = [340, 52, 30, 30];
  const max = Math.max(1, ...months.map((month) => Number(month.total || 0)));
  const step = niceStep(max);
  const ceiling = Math.ceil(max / step) * step;
  const base = height - bottom;
  const scale = (base - top) / ceiling;
  const slot = (width - left) / months.length;
  const bar = Math.min(54, slot * 0.6);

  const grid = [];
  for (let value = 0; value <= ceiling; value += step) {
    const y = base - value * scale;
    grid.push(`<line x1="${left}" x2="${width}" y1="${y}" y2="${y}"/><text class="tick" x="${left - 8}" y="${y + 5}" text-anchor="end">${formatCount(value)}</text>`);
  }

  const columns = months.map((month, index) => {
    const total = Number(month.total || 0);
    const ems = Number(month.ems || 0);
    const fire = Number(month.fire || 0);
    const parts = [['EMS', ems, 'ems'], ['Fire', fire, 'fire'], ['Other', Math.max(0, total - ems - fire), 'other']];
    const x = left + slot * index + (slot - bar) / 2;
    let y = base;
    const marks = parts.map(([label, value, tone], part) => {
      /* Even one call gets a part tall enough to see on a TV. The label above has the exact total. */
      const full = value > 0 ? Math.max(5, value * scale) : 0;
      y -= full;
      const gap = part ? 2 : 0;
      return full > 0
        ? `<rect class="${tone}" x="${x}" y="${y}" width="${bar}" height="${full - gap}"><title>${label}: ${formatCount(value)}</title></rect>`
        : '';
    }).join('');
    const name = String(month.month || month.date || '');
    const label = name.charAt(0) + name.slice(1).toLowerCase();
    return `${marks}
      <text class="total" x="${x + bar / 2}" y="${y - 8}" text-anchor="middle">${formatCount(total)}</text>
      <text x="${x + bar / 2}" y="${height - 6}" text-anchor="middle">${escapeHtml(label)}</text>`;
  }).join('');

  target.innerHTML = `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Calls by month">${grid.join('')}${columns}</svg>`;
}

function renderTypes(counts) {
  const rows = CALL_TYPES
    .map(([key, label, tone]) => ({ label, tone, value: Number(counts[key] || 0) }))
    .sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...rows.map((row) => row.value));
  element('typeBreakdown').innerHTML = rows.map((row) => `
    <div class="bar-row">
      <span>${row.label}</span>
      <div class="bar-track">${row.value ? `<div class="${row.tone}" style="width:${(row.value / max) * 100}%"></div>` : ''}</div>
      <strong>${formatCount(row.value)}</strong>
    </div>
  `).join('');
}

function renderRecent(calls) {
  element('recentList').innerHTML = calls.length ? calls.slice(0, 5).map((call) => {
    const [, label, tone] = CALL_TYPES.find(([key]) => key === call.type) || [null, call.type || 'Uncategorized', 'other'];
    const [date, time] = String(call.timeLabel || '').split(', ');
    const shortTime = String(time || '').replace(/^0/, '').replace(/:\d{2} /, ' ');
    return `
      <div class="call">
        <i class="swatch ${tone}"></i>
        <strong>${escapeHtml(call.address || call.businessName || '--')}</strong>
        <span>${escapeHtml(label)}</span>
        <time>${escapeHtml(`${String(date || '').replace(/\/\d{4}$/, '')} ${shortTime}`.trim() || '--')}</time>
      </div>
    `;
  }).join('') : emptyMarkup('No recent calls');
}

function renderHotspots(addresses) {
  const rows = addresses.slice(0, 10);
  const max = Math.max(1, ...rows.map((row) => Number(row.calls || 0)));
  element('hotspotList').innerHTML = rows.length ? rows.map((row, index) => `
    <div class="busy">
      <span>${index + 1}</span>
      <div>${escapeHtml(row.address || '--')}<div class="bar-track"><div style="width:${(Number(row.calls || 0) / max) * 100}%"></div></div></div>
      <strong>${formatCount(row.calls)}</strong>
    </div>
  `).join('') : emptyMarkup('No address activity');
}

let monthly = [];

startSlide({
  api: '/api/analytics-dashboard',
  fit: () => { if (monthly.length) renderMonthly(monthly); },
  /* New calls stop arriving when Active911 cannot be read, so the totals are only saved data. */
  stale: (data) => Boolean(data.stale || data.active911?.lastPollError),
  render(data) {
    const [year, month, day] = String(data.historyStart || '').split(' ')[0].split('-');
    monthly = data.daily || [];
    setText('rangeText', day ? `Calls since ${month}/${day}/${year}` : 'Horn Lake Fire Department');
    renderKpis(data.totals || {});
    renderMonthly(monthly);
    renderTypes(data.typeCounts || {});
    renderRecent(data.recent || []);
    renderHotspots(data.busiestAddresses || []);
  }
});

function stationTakeoverPath() {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const station = params.get('station');

  const duration = new URLSearchParams(window.location.search).get('takeoverMinutes');
  const takeoverParams = new URLSearchParams();
  takeoverParams.set('returnTo', path.includes('station2') || station === '2'
    ? '/station2'
    : path.includes('station3') || station === '3'
      ? '/station3'
      : '/station1');

  if (duration) takeoverParams.set('durationMinutes', duration);

  const suffix = `?${takeoverParams.toString()}`;

  if (path.includes('station2') || station === '2') return `/station2/alert${suffix}`;
  if (path.includes('station3') || station === '3') return `/station3/alert${suffix}`;
  return `/station1/alert${suffix}`;
}

async function checkActive911Takeover() {
  try {
    const response = await fetch('/api/active911-takeover', { cache: 'no-store' });
    const data = await response.json();
    const latest = Array.isArray(data.recent) ? data.recent[0] : null;

    if (!latest?.id || !latest.sent) return;

    const sentAt = new Date(latest.sent).getTime();
    if (!Number.isFinite(sentAt)) return;

    const isActive = Date.now() - sentAt <= ACTIVE911_TAKEOVER_DURATION_MS;
    if (!isActive) return;

    if (latest.id !== lastTakeoverAlertId) {
      lastTakeoverAlertId = latest.id;
      try {
        sessionStorage.setItem('lastTakeoverAlertId', latest.id);
      } catch (err) {
        console.warn('Browser storage is blocked:', err.message);
      }
      window.location.href = stationTakeoverPath();
    }
  } catch (err) {
    console.warn('Active911 takeover check failed:', err.message);
  }
}

if (ANALYTICS_TAKEOVER_ENABLED) {
  checkActive911Takeover();
  setInterval(checkActive911Takeover, 15000);
}
