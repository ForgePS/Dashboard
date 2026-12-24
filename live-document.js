function statusTone(value) {
  const text = value.toLowerCase();
  if (/not in service|out|oos|repair/.test(text)) return 'bad';
  if (text.includes('in service')) return 'good';
  if (text.includes('reserve')) return 'warn';
  return '';
}

function unitMarkup([name, model, status, comments]) {
  const tone = statusTone(clean(status));
  const detail = [clean(model), clean(comments)].filter(Boolean).join(' · ');
  return `
    <div class="card unit ${tone === 'bad' ? 'is-bad' : ''}">
      <div>
        <h3>${escapeHtml(clean(name) || '--')}</h3>
        ${detail ? `<p>${escapeHtml(detail)}</p>` : ''}
      </div>
      ${clean(status) ? `<span class="pill ${tone}">${escapeHtml(status)}</span>` : ''}
    </div>
  `;
}

function itemMarkup([item, description, date]) {
  return `
    <div class="card item">
      <h3>${escapeHtml(clean(item) || '--')}</h3>
      ${clean(description) ? `<p>${escapeHtml(description)}</p>` : ''}
      ${clean(date) ? `<small>Out of service since ${escapeHtml(date)}</small>` : ''}
    </div>
  `;
}

const unitList = document.getElementById('unitStatusList');
const oosList = document.getElementById('oosList');

startSlide({
  api: '/api/live-document',
  forceFirst: true,
  /* With no saved sheet, the server sends a built-in example list. Only real sheet data has rawRows. */
  usable: (data) => !data.error || Array.isArray(data.rawRows),
  fit() {
    fitSlide(unitList, 1.1);
    fitSlide(oosList, 1.1);
  },
  render(data) {
    const units = data.sections?.unitStatus?.rows || [];
    const items = data.sections?.oosEquipment?.rows || [];
    const count = (tone) => units.filter((row) => statusTone(clean(row[2])) === tone).length;
    const out = count('bad');

    renderCounts([
      ['In service', count('good'), 'good'],
      ['Reserve', count('warn'), 'warn'],
      ['Units out', out, out ? 'bad' : '']
    ]);
    unitList.innerHTML = units.length
      ? `<div class="units">${units.map(unitMarkup).join('')}</div>`
      : emptyMarkup('No units listed');
    oosList.innerHTML = items.length
      ? `<div class="items">${items.map(itemMarkup).join('')}</div>`
      : `<div class="card" style="height:100%">${emptyMarkup('None listed', 'No equipment is listed as out of service.')}</div>`;
  }
});
