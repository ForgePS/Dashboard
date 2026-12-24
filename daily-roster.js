function seatMarkup(person, trade = false) {
  const vacant = person?.isVacant;
  const position = clean(person?.position);
  const label = position.toUpperCase() === 'EMT DRIVER' ? 'EMT/Driver' : position;
  return `
    <div class="seat ${vacant ? 'vacant' : ''} ${trade ? 'trade' : ''}">
      <strong>${escapeHtml(vacant ? 'Vacant' : clean(person?.name) || '--')}</strong>
      <span>${escapeHtml(label || '--')}</span>
    </div>
  `;
}

function rigMarkup(rig) {
  const support = (rig.supportRows || []).filter((person) => !person.isPlaceholder);
  return `
    <article class="card rig">
      <h3>${escapeHtml(clean(rig.name) || '--')}</h3>
      <div class="seats">
        ${(rig.personnel || []).map((person) => seatMarkup(person)).join('')}
        ${support.length ? `<div class="support-title">1/2 shifts and trades</div>${support.map((person) => seatMarkup(person, true)).join('')}` : ''}
      </div>
    </article>
  `;
}

const body = document.getElementById('slideBody');
const fitRoster = () => fitSlide(body, 1.2);

function renderRoster(data) {
  const rows = data.rows || [];
  const isCommand = (row) => !row.right && /battalion/i.test(row.station || '');
  const stations = rows.filter((row) => !isCommand(row));
  const rigs = (row) => [...(row.left || []), row.right].filter(Boolean);
  const vacant = rows.flatMap(rigs).flatMap((rig) => rig.personnel || []).filter((person) => person.isVacant).length;

  setText('rosterDate', data.dateLabel || 'Daily roster');
  renderCounts([['Open seats', vacant, vacant ? 'bad' : '']]);
  body.innerHTML = rows.length ? `
    <div class="roster">
      <div class="roster-top">${rows.filter(isCommand).flatMap(rigs).map(rigMarkup).join('')}</div>
      <div class="roster-stations" style="--cols:${stations.length || 1}">
        ${stations.map((row) => `
          <section class="station">
            <h2>${escapeHtml(row.station || '')}</h2>
            ${rigs(row).map(rigMarkup).join('')}
          </section>
        `).join('')}
      </div>
    </div>
  ` : emptyMarkup('Roster not available');
  fitRoster();
}

/* The server puts the last roster in the page so the slide is never blank. */
if (window.__ROSTER_BOOTSTRAP__?.ok) renderRoster(window.__ROSTER_BOOTSTRAP__);

startSlide({
  api: '/api/daily-roster',
  fit: fitRoster,
  render: renderRoster,
  refreshWhenStale: true
});
