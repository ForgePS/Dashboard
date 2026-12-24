const known = (value) => value !== null && value !== undefined && value !== '';
const degree = (value) => (known(value) ? `${Math.round(Number(value))}°` : '--°');
const unit = (value, suffix) => (known(value) ? `${value}${suffix}` : '--');
const inch = (value) => (known(value) && Number.isFinite(Number(value)) ? `${Number(value).toFixed(2)} in` : '--');

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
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
  const details = [
    known(day.precipitationProbability) ? `Rain ${day.precipitationProbability}%` : '',
    known(day.precipitationIn) ? inch(day.precipitationIn) : '',
    known(day.windMph) ? `Wind ${day.windMph} mph` : ''
  ].filter(Boolean).join(' · ');

  return `
    <article class="card forecast-card">
      <h2>${escapeHtml(dayName(day.date))}</h2>
      <strong>${degree(day.high)} <small>/ ${degree(day.low)}</small></strong>
      <p>${escapeHtml(day.condition || '--')}</p>
      <p>${escapeHtml(details)}</p>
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
    setText('temperature', degree(current.temp ?? data.temp));
    setText('condition', current.condition || data.condition || 'Current weather');
    setText('feelsLike', `Feels like ${degree(current.feelsLike)}`);
    setText('highLow', `High ${degree(current.high)} / Low ${degree(current.low)}`);
    setText('sunrise', formatTime(current.sunrise));
    setText('sunset', formatTime(current.sunset));
    setText('windSpeed', unit(current.windMph ?? data.windMph, ' mph'));
    setText('windGust', unit(current.windGustMph, ' mph'));
    setText('windDirection', current.windDir || data.windDir || '--');
    setText('humidity', unit(current.humidity, '%'));
    setText('dewPoint', degree(current.dewPoint));
    setText('pressure', unit(current.pressureInHg, ' inHg'));
    setText('cloudCover', unit(current.cloudCover, '%'));
    setText('uvIndex', unit(current.uvIndex, ''));
    setText('currentPrecip', inch(current.precipitationIn));
    setText('precip12', inch(current.precipitation12In));
    setText('precip24', inch(current.precipitation24In));
    setText('rainChance', unit(today?.precipitationProbability, '%'));
    setText('airQuality', current.airQualityLabel || '--');
    document.getElementById('forecast').innerHTML = (data.forecast || []).slice(0, 3).map(forecastMarkup).join('');
  }
});
