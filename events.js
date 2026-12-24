const MAX_EVENTS = 9;

function dateMarkup(event) {
  const label = clean(event.dateLabel);
  const match = label.match(/^([A-Za-z]{3,})\s+(\d.*)$/);
  if (!match) return `<div class="event-date"><strong class="long">${escapeHtml(label || 'TBD')}</strong></div>`;
  return `<div class="event-date"><span>${escapeHtml(match[1])}</span><strong class="${match[2].length > 2 ? 'long' : ''}">${escapeHtml(match[2])}</strong></div>`;
}

function eventMarkup(event) {
  const category = clean(event.category).toUpperCase() === 'DEPARTMENT EVENT' ? '' : clean(event.category);
  const status = clean(event.status) || 'Scheduled';
  const tone = /cancel/i.test(status) ? 'bad' : /postpone|tentative|pending/i.test(status) ? 'warn' : 'good';
  const details = [
    ['Time', event.time],
    ['Location', event.location],
    ['Contact', event.owner],
    ['Notes', event.notes]
  ].filter(([, value]) => clean(value));

  return `
    <article class="card event">
      ${dateMarkup(event)}
      <div>
        <h2>${escapeHtml(event.title || 'Untitled Event')}</h2>
        <div class="event-tags">
          <span class="pill ${tone}">${escapeHtml(status)}</span>
          ${category ? `<span class="pill">${escapeHtml(category)}</span>` : ''}
        </div>
        <dl>${details.map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`).join('')}</dl>
      </div>
    </article>
  `;
}

function isThisMonth(event) {
  const now = new Date();
  return event.monthKey === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

const body = document.getElementById('slideBody');

startSlide({
  api: '/api/events',
  usable: (data) => data.connected !== false,
  fit: () => fitSlide(body, 1.15),
  render(data) {
    const events = data.events || [];
    const shown = events.slice(0, MAX_EVENTS);
    const counts = [['Upcoming', events.length], ['This month', events.filter(isThisMonth).length]];
    if (events.length > MAX_EVENTS) counts.push(['Not shown', events.length - MAX_EVENTS]);

    renderCounts(counts);
    body.innerHTML = shown.length
      ? `<div class="events" style="--cols:${shown.length === 1 ? 1 : shown.length > 4 ? 3 : 2}">${shown.map(eventMarkup).join('')}</div>`
      : emptyMarkup('No upcoming events', 'New events show here when they are added to the events sheet.');
  }
});
