const WARN_DAYS = 90;

function daysUntil(value) {
  const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!match) return null;
  const year = Number(match[3].length === 2 ? `20${match[3]}` : match[3]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(year, Number(match[1]) - 1, Number(match[2])) - today) / 86400000);
}

function certTone(date) {
  const days = daysUntil(date);
  if (days === null) return '';
  if (days < 0) return 'bad';
  return days <= WARN_DAYS ? 'warn' : '';
}

function certMarkup(cert) {
  if (!cert.name && !cert.date) return '<div></div>';
  return `<div class="cert ${certTone(cert.date)}"><span>${escapeHtml(cert.name)}</span><b>${escapeHtml(cert.date || 'No date')}</b></div>`;
}

const body = document.getElementById('slideBody');

startSlide({
  api: '/api/ems-expiration-dates',
  forceFirst: true,
  usable: (data) => !data.error || data.section?.rows?.length > 0,
  fit: () => fitSlide(body, 1.4),
  render(data) {
    const people = (data.section?.rows || []).map((row) => ({
      name: clean(row[0]) || '--',
      certs: [
        { name: clean(row[1]), date: clean(row[2]) },
        { name: clean(row[3]), date: clean(row[4]) }
      ]
    }));
    const tones = people.flatMap((person) => person.certs.map((cert) => certTone(cert.date)));
    const expired = tones.filter((tone) => tone === 'bad').length;
    const soon = tones.filter((tone) => tone === 'warn').length;
    const cols = people.length > 36 ? 3 : people.length > 14 ? 2 : 1;

    renderCounts([
      ['Expired', expired, expired ? 'bad' : ''],
      [`Next ${WARN_DAYS} days`, soon, soon ? 'warn' : '']
    ]);
    body.innerHTML = people.length
      ? `<div class="certs" style="--cols:${cols};--rows:${Math.ceil(people.length / cols)}">
          ${people.map((person) => `
            <div class="cert-row"><strong>${escapeHtml(person.name)}</strong>${person.certs.map(certMarkup).join('')}</div>
          `).join('')}
        </div>`
      : emptyMarkup('No expiration dates listed');
  }
});
