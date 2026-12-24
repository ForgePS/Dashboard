function statusTone(value) {
  const text = value.toLowerCase();
  if (/not|denied|cancel|drop|fail/.test(text)) return 'bad';
  if (/wait|pend|request/.test(text)) return 'warn';
  if (/enroll|complet|approv|confirm|pass/.test(text)) return 'good';
  return '';
}

/* One section per course, in sheet order. People whose date differs from the course keep their own date. */
function groupCourses(rows) {
  const courses = new Map();
  rows.forEach(([name, course, date, status]) => {
    const title = clean(course) || 'Course not listed';
    const key = title.toLowerCase();
    if (!courses.has(key)) courses.set(key, { title, people: [] });
    courses.get(key).people.push({ name: clean(name) || '--', date: clean(date), status: clean(status) });
  });

  return [...courses.values()].map((course) => {
    const tally = {};
    course.people.forEach(({ date }) => { tally[date] = (tally[date] || 0) + 1; });
    course.date = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0] || '';
    return course;
  });
}

function courseMarkup(course) {
  return `
    <article class="card course">
      <div class="course-head">
        <h2>${escapeHtml(course.title)}</h2>
        <div class="course-date">${escapeHtml(course.date || 'Date not listed')}</div>
      </div>
      <div class="people">
        ${course.people.map((person) => `
          <div class="person">
            <strong>${escapeHtml(person.name)}${person.date !== course.date ? `<small>${escapeHtml(person.date || 'Date not listed')}</small>` : ''}</strong>
            ${person.status ? `<span class="pill ${statusTone(person.status)}">${escapeHtml(person.status)}</span>` : ''}
          </div>
        `).join('')}
      </div>
    </article>
  `;
}

const body = document.getElementById('slideBody');

startSlide({
  api: '/api/training-schedule',
  forceFirst: true,
  usable: (data) => !data.error || data.section?.rows?.length > 0,
  fit: () => fitSlide(body, 1.15),
  render(data) {
    const rows = data.section?.rows || [];
    const courses = groupCourses(rows);
    renderCounts([['Courses', courses.length], ['Students', rows.length]]);
    body.innerHTML = rows.length
      ? `<div class="courses ${courses.length > 6 ? 'many' : ''}">${courses.map(courseMarkup).join('')}</div>`
      : emptyMarkup('No training scheduled');
  }
});
