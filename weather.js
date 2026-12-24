const known = (value) => value !== null && value !== undefined && value !== '';
const degree = (value) => (known(value) ? `${Math.round(Number(value))}°` : '--°');
const unit = (value, suffix) => (known(value) ? `${value}${suffix}` : '--');
const inch = (value) => (known(value) && Number.isFinite(Number(value)) ? `${Number(value).toFixed(2)} in` : '--');


/* Weather icons, drawn on a 64 x 64 grid */
const CLOUD = 'M19 50h27a11 11 0 0 0 1.6-21.9A16 16 0 0 0 17.3 27 11.6 11.6 0 0 0 19 50z';
const SUN = '<circle cx="32" cy="32" r="13" fill="#fbbf24"/><g stroke="#fbbf24" stroke-width="4.5" stroke-linecap="round"><path d="M32 6v6M32 52v6M6 32h6M52 32h6M13.6 13.6l4.3 4.3M46.1 46.1l4.3 4.3M13.6 50.4l4.3-4.3M46.1 17.9l4.3-4.3"/></g>';
const MOON = '<path d="M40 8a25 25 0 1 0 16 33A21 21 0 0 1 40 8z" fill="#fde68a"/>';
const cloud = (fill, y = 0) => `<path transform="translate(0 ${y})" d="${CLOUD}" fill="${fill}"/>`;
const small = (art) => `<g transform="translate(27 1) scale(.56)">${art}</g>`;
const ICONS = {
  sun: SUN,
  moon: MOON,
  partly: small(SUN) + cloud('#e2e8f0', 5),
  'partly-night': small(MOON) + cloud('#cbd5e1', 5),
  cloud: '<g transform="translate(16 -3) scale(.75)">' + cloud('#94a3b8') + '</g>' + cloud('#e2e8f0', 5),
  rain: cloud('#cbd5e1', -9) + '<g stroke="#60a5fa" stroke-width="4.5" stroke-linecap="round"><path d="M21 47l-3 9M33 47l-3 9M45 47l-3 9"/></g>',
  storm: cloud('#cbd5e1', -9) + '<path d="M35 37l-11 14h8l-4 11 13-16h-8l5-9z" fill="#fbbf24"/>',
  snow: cloud('#cbd5e1', -9) + '<g fill="#fff"><circle cx="19" cy="50" r="3.2"/><circle cx="32" cy="50" r="3.2"/><circle cx="45" cy="50" r="3.2"/><circle cx="25" cy="59" r="3.2"/><circle cx="39" cy="59" r="3.2"/></g>',
  fog: cloud('#cbd5e1', -11) + '<g stroke="#cbd5e1" stroke-width="4.5" stroke-linecap="round"><path d="M12 47h40M18 57h28"/></g>',
  wind: '<g fill="none" stroke="#e2e8f0" stroke-width="5" stroke-linecap="round"><path d="M7 25h31a8 8 0 1 0-8-8M7 36h43a8 8 0 1 1-8 8M7 47h20a6 6 0 1 1-6 6"/></g>'
};
const icon = (kind) => `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true">${ICONS[kind]}</svg>`;

function skyKind(condition, night = false) {
  const text = String(condition || '').toLowerCase();
  if (/thunder|storm|tornado/.test(text)) return 'storm';
  if (/snow|sleet|ice|flurr|freez|blizzard|wintry/.test(text)) return 'snow';
  if (/rain|shower|drizzle/.test(text)) return 'rain';
  if (/fog|haze|mist|smoke/.test(text)) return 'fog';
  if (/partly|mostly sunny|mostly clear/.test(text)) return night ? 'partly-night' : 'partly';
  if (/cloud|overcast/.test(text)) return 'cloud';
  if (/wind|breez/.test(text)) return 'wind';
  if (/sun|clear|fair|hot/.test(text)) return night ? 'moon' : 'sun';
  return 'cloud';
}

/* Sunrise and sunset arrive as Horn Lake local time without a zone, so compare the time of day only. */
function clockMinutes(value) {
  const match = String(value || '').match(/T(\d{2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function clockLabel(minutes) {
  if (minutes === null) return '--';
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

function centralMinutesNow() {
  const time = new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit' });
  return clockMinutes(`T${time}`);
}

/* The sun's height is a half ellipse from sunrise to sunset. No sun is drawn at night. */
function sunArcMarkup(progress) {
  const day = progress >= 0 && progress <= 1;
  const angle = Math.PI * (1 - progress);
  const x = 200 + 180 * Math.cos(angle);
  const y = 80 - 66 * Math.sin(angle);
  const path = 'M20 80A180 66 0 0 1 380 80';
  return `
    <path d="${path}" fill="none" stroke="#4b5b72" stroke-width="5"/>
    ${day ? `<path d="${path}" fill="none" stroke="#fbbf24" stroke-width="5" pathLength="100" stroke-dasharray="${progress * 100} 100"/>` : ''}
    <path d="M4 80h392" stroke="#4b5b72" stroke-width="3"/>
    ${day ? `<circle cx="${x}" cy="${y}" r="11" fill="#fbbf24" stroke="#1f2937" stroke-width="3"/>` : ''}
  `;
}

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

/* The arrow points the way the wind is blowing: a west wind points east. */
function renderWind(from) {
  const index = COMPASS.indexOf(String(from || '').toUpperCase());
  const arrow = document.getElementById('windArrow');
  arrow.setAttribute('visibility', index < 0 ? 'hidden' : 'visible');
  if (index >= 0) arrow.setAttribute('transform', `rotate(${index * 22.5 + 180} 60 60)`);
  setText('windDirection', from ? `from the ${from}` : '');
}

function setMeter(id, value) {
  document.getElementById(id).style.width = known(value) ? `${Math.max(0, Math.min(100, Number(value)))}%` : '0';
}

const forecastDate = (value) => new Date(`${value}T12:00:00`);
const isToday = (value) => forecastDate(value).toDateString() === new Date().toDateString();

function dayName(value) {
  const date = forecastDate(value);
  if (Number.isNaN(date.getTime())) return 'Forecast';
  if (isToday(value)) return 'Today';
  return date.toLocaleDateString('en-US', { weekday: 'long' });
}

function forecastMarkup(day) {
  const kind = skyKind(day.condition);
  const rain = [
    known(day.precipitationProbability) ? `${kind === 'snow' ? 'Snow' : 'Rain'} ${day.precipitationProbability}%` : '',
    known(day.precipitationIn) && Number(day.precipitationIn) > 0 ? inch(day.precipitationIn) : ''
  ].filter(Boolean).join(', ');

  return `
    <article class="card forecast-card">
      ${icon(kind)}
      <div>
        <h2>${escapeHtml(dayName(day.date))}</h2>
        <p class="forecast-text">${escapeHtml(day.condition || '--')}</p>
        ${rain ? `<p>${escapeHtml(rain)}</p>` : ''}
        ${known(day.windMph) ? `<p>Wind ${escapeHtml(day.windMph)} mph</p>` : ''}
      </div>
      <div class="forecast-temps"><strong>${degree(day.high)}</strong><span>Low ${degree(day.low)}</span></div>
    </article>
  `;
}

startSlide({
  api: '/api/weather',
  refreshMs: 5 * 60 * 1000,
  usable: (data) => data.source !== 'fallback',
  render(data) {
    const current = data.current || {};
    /* The first forecast day can be tomorrow, so match today by date. */
    const today = (data.forecast || []).find((day) => isToday(day.date));
    const condition = current.condition || data.condition || 'Current weather';
    const sunrise = clockMinutes(current.sunrise);
    const sunset = clockMinutes(current.sunset);
    const hasSun = sunrise !== null && sunset !== null && sunset > sunrise;
    const progress = hasSun ? (centralMinutesNow() - sunrise) / (sunset - sunrise) : -1;
    const sky = skyKind(condition, hasSun && (progress < 0 || progress > 1));

    document.getElementById('now').dataset.sky = sky;
    document.getElementById('nowIcon').innerHTML = icon(sky);
    setText('temperature', degree(current.temp ?? data.temp));
    setText('condition', condition);
    setText('feelsLike', degree(current.feelsLike));
    setText('high', degree(current.high));
    setText('low', degree(current.low));

    setText('windSpeed', unit(current.windMph ?? data.windMph, ' mph'));
    setText('windGust', known(current.windGustMph) ? `Gusts ${current.windGustMph} mph` : '');
    renderWind(current.windDir || data.windDir);

    setText('rainChance', unit(today?.precipitationProbability, '%'));
    setMeter('rainMeter', today?.precipitationProbability);
    setText('currentPrecip', inch(current.precipitationIn));
    setText('precip12', inch(current.precipitation12In));
    setText('precip24', inch(current.precipitation24In));

    setText('humidity', unit(current.humidity, '%'));
    setMeter('humidityMeter', current.humidity);
    setText('dewPoint', degree(current.dewPoint));
    setText('cloudCover', unit(current.cloudCover, '%'));
    setText('pressure', unit(current.pressureInHg, ' in'));

    document.getElementById('sunArc').innerHTML = sunArcMarkup(progress);
    setText('sunrise', clockLabel(sunrise));
    setText('sunset', clockLabel(sunset));
    setText('airQuality', current.airQualityLabel || '--');
    setText('uvIndex', unit(current.uvIndex, ''));
    document.getElementById('forecast').innerHTML = (data.forecast || []).slice(0, 3).map(forecastMarkup).join('');
  }
});
