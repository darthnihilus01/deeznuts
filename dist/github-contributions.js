{
  const calendarTemplate = document.querySelector('#about-contributions-template');
  const calendars = document.querySelectorAll('.about-contributions');
  const calendarWeeks = 26;
  const daysPerWeek = 7;

  for (const calendar of calendars) {
    calendar.append(calendarTemplate.content.cloneNode(true));
  }

  async function loadContributionCalendars() {
    const response = await fetch('https://github-contributions-api.jogruber.de/v4/darthnihilus01?y=last', {
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error('Contribution feed unavailable');
    const {contributions} = await response.json();
    const latest = new Date(contributions.at(-1).date);
    const remainingDaysThisWeek = daysPerWeek - 1 - latest.getUTCDay();
    const displayedDayCount = calendarWeeks * daysPerWeek - remainingDaysThisWeek;
    const days = contributions.slice(-displayedDayCount);
    const count = days.reduce((total, day) => total + day.count, 0);
    const summary = `${count} contributions · last ${calendarWeeks} weeks`;
    const tiles = document.createDocumentFragment();

    for (const {date, count, level} of days) {
      const tile = document.createElement('span');
      tile.className = 'contribution-tile';
      tile.dataset.level = level;
      tile.title = `${date} · ${count} ${count === 1 ? 'contribution' : 'contributions'}`;
      tiles.append(tile);
    }

    for (const calendar of calendars) {
      const grid = calendar.querySelector('.contribution-grid');
      const caption = calendar.querySelector('.contribution-summary');
      grid.append(tiles.cloneNode(true));
      grid.setAttribute('aria-label', 'Daily GitHub activity, with darker tiles for more contributions');
      grid.hidden = false;
      caption.textContent = summary;
      caption.hidden = false;
    }
  }

  loadContributionCalendars().catch(() => {
    for (const caption of document.querySelectorAll('.contribution-summary')) {
      caption.textContent = 'Contribution tiles unavailable';
      caption.hidden = false;
    }
  });
}
