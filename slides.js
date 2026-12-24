/* Shared helpers for the station slides. */
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clean(value) {
  const text = String(value ?? '').trim();
  return text === '--' ? '' : text;
}

/* counts: [label, number, tone] */
function renderCounts(counts) {
  const target = document.getElementById('slideCounts');
  if (!target) return;
  target.innerHTML = counts
    .map(([label, value, tone]) => `<div class="count ${tone || ''}"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`)
    .join('');
}

function emptyMarkup(title, detail = '') {
  return `<div class="empty"><strong>${escapeHtml(title)}</strong>${detail ? `<span>${escapeHtml(detail)}</span>` : ''}</div>`;
}

/* Shrinks the text in a box until the whole list fits, so nothing is cut off. */
function fitSlide(box, max = 1) {
  if (!box) return;
  const phone = window.matchMedia('(max-width: 800px) and (orientation: portrait)').matches;
  let size = max;
  box.style.fontSize = `${phone ? 1 : size}rem`;
  if (phone) return;
  const list = box.firstElementChild;
  if (!list) return;
  const style = getComputedStyle(box);
  const room = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  while (list.scrollHeight > room + 1 && size > 0.3) {
    size -= 0.02;
    box.style.fontSize = `${size}rem`;
  }
}

function startSlide({ api, forceFirst = false, refreshMs = 30000, refreshWhenStale = false, initial = null, usable = () => true, stale = (data) => Boolean(data.stale), render, fit }) {
  let hasData = false;

  function show(data, saved) {
    render(data);
    hasData = true;
    if (fit) fit();
    document.body.classList.toggle('is-stale', saved);
    setText('statusText', saved ? 'Showing saved data' : 'Live data');
    setText('updatedText', `Updated ${data.updatedLabel || '--'}`);
  }

  async function refresh(force) {
    try {
      const params = new URLSearchParams({ ts: Date.now() });
      if (force) params.set('force', 'true');
      const response = await fetch(`${api}?${params}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      /* Some feeds answer ok with a placeholder when their source is down. */
      if (!data.ok || !usable(data)) throw new Error(data.error || 'No data');

      show(data, stale(data));
      return data;
    } catch (err) {
      console.error('Slide update failed:', err);
      document.body.classList.add('is-stale');
      if (!hasData) {
        document.querySelectorAll('#slideBody, .panel-list').forEach((box) => {
          box.innerHTML = emptyMarkup('Not available right now', 'This slide will fill in when the data is back.');
        });
      }
      setText('statusText', hasData ? 'Update failed, showing last data' : 'Data not available');
      return null;
    }
  }

  /* A copy saved in the page shows first and counts as saved data until the feed answers. */
  if (initial?.ok) show(initial, true);

  refresh(forceFirst).then((data) => {
    if (refreshWhenStale && data?.stale) refresh(true);
  });
  setInterval(() => refresh(false), refreshMs);
  if (fit) {
    window.addEventListener('resize', fit);
    if (document.fonts) document.fonts.ready.then(fit);
  }
}
