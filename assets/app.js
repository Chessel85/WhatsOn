// Registry of enabled feeds. Add a new feed by adding an entry here plus
// a matching overview card / detail page — see CLAUDE.md.
const FEEDS = {
  weather: {
    staleAfterHours: 3,
    dataUrl: 'data/current/weather.json',
    renderSummary(data, container) {
      const c = currentHourlyReading(data.hourly);
      const p = document.createElement('p');
      p.textContent = `Currently ${Math.round(c.temperature_c)}°C, ${c.condition}`;
      container.replaceChildren(p);
    },
    renderDetail(data, container) {
      const c = currentHourlyReading(data.hourly);
      const elements = [];

      pushHeading(elements, 'Current conditions');

      const current = document.createElement('p');
      current.innerHTML = `
        As of <time datetime="${c.time}">${formatDateTime(c.time)}</time>:
        ${Math.round(c.temperature_c)}°C, feels like ${Math.round(c.feels_like_c)}°C, ${c.condition}.
        Wind ${Math.round(c.wind_speed_mph)} mph ${c.wind_direction}, humidity ${c.humidity_percent}%, precipitation ${c.precipitation_mm} mm.
      `;
      elements.push(current);

      const currentTime = new Date(c.time);
      for (const [dateKey, hours] of groupByLocalDate(data.hourly.filter((h) => new Date(h.time) >= currentTime))) {
        const dayLabel = formatDayHeading(dateKey);

        pushHeading(elements, dayLabel);

        const table = document.createElement('table');
        table.innerHTML = `
          <caption>Hourly forecast — ${dayLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Temperature</th>
              <th scope="col">Conditions</th>
              <th scope="col">Chance of rain</th>
              <th scope="col">Wind</th>
              <th scope="col">Humidity</th>
            </tr>
          </thead>
          <tbody>
            ${hours.map((h) => `
              <tr>
                <th scope="row">${formatTime(h.time)}</th>
                <td>${Math.round(h.temperature_c)}°C</td>
                <td>${h.condition}</td>
                <td>${h.precipitation_probability}%</td>
                <td>${Math.round(h.wind_speed_mph)} mph ${h.wind_direction}</td>
                <td>${h.humidity_percent}%</td>
              </tr>
            `).join('')}
          </tbody>
        `;
        elements.push(table);
      }

      pushHeading(elements, 'Last 5 days');

      const recentTable = document.createElement('table');
      recentTable.innerHTML = `
        <caption>Recent daily summary</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Daylight</th>
            <th scope="col">Sunshine</th>
            <th scope="col">Rain</th>
            <th scope="col">Average wind</th>
          </tr>
        </thead>
        <tbody>
          ${data.recent_days.map((d) => `
            <tr>
              <th scope="row">${formatDayHeading(d.date)}</th>
              <td>${formatHoursMinutes(d.daylight)}</td>
              <td>${formatHoursMinutes(d.sunshine)}</td>
              <td>${d.precipitation_mm} mm</td>
              <td>${d.wind_speed_mph_avg} mph</td>
            </tr>
          `).join('')}
        </tbody>
      `;
      elements.push(recentTable);

      pushFetchedAt(elements, data, 'Open-Meteo');

      container.replaceChildren(...elements);
    },
  },

  astronomy: {
    staleAfterHours: 36,
    dataUrl: 'data/current/astronomy.json',
    renderSummary(data, container) {
      const today = data.days.find((d) => d.date === localDateKey(now()));
      if (!today) {
        const p = document.createElement('p');
        p.textContent = "Today's sun and moon times aren't in the latest data yet.";
        container.replaceChildren(p);
        return;
      }

      const sunP = document.createElement('p');
      sunP.textContent = `Sunrise ${formatTime(today.sunrise)}, sunset ${formatTime(today.sunset)}.`;

      const moonP = document.createElement('p');
      const rise = today.moonrise ? formatTime(today.moonrise) : 'none today';
      const set = today.moonset ? formatTime(today.moonset) : 'none today';
      moonP.textContent = `Moonrise ${rise}, moonset ${set}. ${today.moon_phase}, ${Math.round(today.moon_illumination_percent)}% illuminated.`;

      const elements = [sunP, moonP];

      const season = data.next_solstice_equinox;
      if (season && isUpcoming(season.date) && daysUntil(season.date) <= 7) {
        const seasonP = document.createElement('p');
        seasonP.textContent = `${season.name} ${formatDaysUntil(daysUntil(season.date))}: ${formatDayHeading(localDateKey(new Date(season.date)))} at ${formatTime(season.date)}.`;
        elements.push(seasonP);
      }

      container.replaceChildren(...elements);
    },
    renderDetail(data, container) {
      const elements = [];

      pushHeading(elements, 'Sun & moon — next 7 days');

      const todayKey = localDateKey(now());
      const upcomingDays = data.days.filter((d) => d.date >= todayKey);
      if (!upcomingDays.length) {
        const none = document.createElement('p');
        none.textContent = 'No current sun and moon times — the data needs refreshing.';
        elements.push(none);
      }

      const table = document.createElement('table');
      table.innerHTML = `
        <caption>Sunrise, sunset and moon phase — Southampton</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Sunrise</th>
            <th scope="col">Sunset</th>
            <th scope="col">Day length</th>
            <th scope="col">Moonrise</th>
            <th scope="col">Moonset</th>
            <th scope="col">Moon phase</th>
            <th scope="col">Illuminated</th>
          </tr>
        </thead>
        <tbody>
          ${upcomingDays.map((d) => `
            <tr>
              <th scope="row">${formatDayHeading(d.date)}</th>
              <td>${formatTimeWithSeconds(d.sunrise)}</td>
              <td>${formatTimeWithSeconds(d.sunset)}</td>
              <td>${formatDayLength(d)}</td>
              <td>${d.moonrise ? formatTime(d.moonrise) : '—'}</td>
              <td>${d.moonset ? formatTime(d.moonset) : '—'}</td>
              <td>${d.moon_phase}</td>
              <td>${Math.round(d.moon_illumination_percent)}%</td>
            </tr>
          `).join('')}
        </tbody>
      `;
      if (upcomingDays.length) elements.push(table);

      pushHeading(elements, 'Orbital events');

      elements.push(
        orbitalEventP(`Next lunar ${data.moon_apsis.type}`, data.moon_apsis.date, ', '),
        orbitalEventP(`Next Earth ${data.earth_apsis.type}`, data.earth_apsis.date, ', '),
        orbitalEventP(`Next solstice/equinox — ${data.next_solstice_equinox.name}`, data.next_solstice_equinox.date, ', '),
      );

      pushFetchedAt(elements, data, 'sunrisesunset.io / NASA JPL DE421 ephemeris');

      container.replaceChildren(...elements);
    },
  },

  tides: {
    staleAfterHours: 36,
    dataUrl: 'data/current/tides.json',
    renderSummary(data, container) {
      const todayKey = localDateKey(now());
      const todaysEvents = (groupByLocalDate(data.events.filter((e) => isUpcoming(e.time))).get(todayKey)) || [];
      const highs = todaysEvents.filter((e) => e.event_type === 'High tide').map((e) => formatTime(e.time));
      const lows = todaysEvents.filter((e) => e.event_type === 'Low tide').map((e) => formatTime(e.time));

      const cycleP = document.createElement('p');
      cycleP.textContent = formatTidalCycle(currentTidalCycle());

      const highP = document.createElement('p');
      highP.textContent = highs.length ? `High tides still to come today: ${highs.join(', ')}` : 'No more high tides today.';

      const lowP = document.createElement('p');
      lowP.textContent = lows.length ? `Low tides still to come today: ${lows.join(', ')}` : 'No more low tides today.';

      container.replaceChildren(cycleP, highP, lowP);
    },
    renderDetail(data, container) {
      const elements = [];

      pushHeading(elements, 'Tidal cycle');

      const cycleP = document.createElement('p');
      cycleP.textContent = formatTidalCycle(currentTidalCycle());
      elements.push(cycleP);

      for (const [dateKey, events] of groupByLocalDate(data.events.filter((e) => isUpcoming(e.time)))) {
        const dayLabel = formatDayHeading(dateKey);

        pushHeading(elements, dayLabel);

        const table = document.createElement('table');
        table.innerHTML = `
          <caption>Tide times — ${dayLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Tide</th>
              <th scope="col">Height</th>
            </tr>
          </thead>
          <tbody>
            ${events.map((e) => `
              <tr>
                <th scope="row">${formatTime(e.time)}</th>
                <td>${e.event_type}</td>
                <td>${e.height_m}m</td>
              </tr>
            `).join('')}
          </tbody>
        `;
        elements.push(table);
      }

      pushFetchedAt(elements, data, 'the ADMIRALTY UK Tidal API');

      container.replaceChildren(...elements);
    },
  },

  cruise_ships: {
    staleAfterHours: 48,
    dataUrl: 'data/current/cruise_ships.json',
    renderSummary(data, container) {
      const todayKey = localDateKey(now());
      const arrivals = data.visits.filter((v) => v.arrival && v.arrival.date === todayKey && shipEventPending(v.arrival));
      const departures = data.visits.filter((v) => v.departure && v.departure.date === todayKey && shipEventPending(v.departure));

      const arrivalP = document.createElement('p');
      arrivalP.textContent = arrivals.length
        ? `Still to arrive today: ${arrivals.map((v) => `${v.ship_name} (${formatShipTime(v.arrival)})`).join(', ')}`
        : 'No more cruise ships arriving today.';

      const departureP = document.createElement('p');
      departureP.textContent = departures.length
        ? `Still to depart today: ${departures.map((v) => `${v.ship_name} (${formatShipTime(v.departure)})`).join(', ')}`
        : 'No more cruise ships departing today.';

      container.replaceChildren(arrivalP, departureP);
    },
    renderDetail(data, container) {
      const elements = [];

      const groups = new Map();
      const todayKey = localDateKey(now());
      for (const visit of data.visits) {
        // Visit is over once its last event (departure, else arrival) has passed.
        const last = visit.departure || visit.arrival;
        if (!shipEventPending(last)) continue;
        // A ship already alongside (arrived on an earlier day) sits under today.
        let dateKey = (visit.arrival || visit.departure).date;
        if (dateKey < todayKey) dateKey = todayKey;
        if (!groups.has(dateKey)) groups.set(dateKey, []);
        groups.get(dateKey).push(visit);
      }

      for (const [dateKey, visits] of groups) {
        const dayLabel = formatDayHeading(dateKey);

        pushHeading(elements, dayLabel);

        const table = document.createElement('table');
        table.innerHTML = `
          <caption>Cruise ships — ${dayLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Ship</th>
              <th scope="col">Berth</th>
              <th scope="col">Arrival</th>
              <th scope="col">Departure</th>
            </tr>
          </thead>
          <tbody>
            ${visits.map((v) => `
              <tr>
                <th scope="row">${formatShipNameLink(v.links, v.ship_name)}</th>
                <td>${v.berth}</td>
                <td>${formatShipTime(v.arrival)}</td>
                <td>${formatShipTime(v.departure)}</td>
              </tr>
            `).join('')}
          </tbody>
        `;
        elements.push(table);
      }

      if (!groups.size) {
        const none = document.createElement('p');
        none.textContent = 'No upcoming cruise ship visits listed.';
        elements.push(none);
      }

      pushFetchedAt(elements, data, 'Southampton VTS');

      container.replaceChildren(...elements);
    },
  },

  city_events: {
    staleAfterHours: 36,
    dataUrl: 'data/current/city_events.json',
    renderSummary(data, container) {
      const p = document.createElement('p');
      const events = upcomingEvents(data.events);
      if (!events.length) {
        p.textContent = 'No upcoming events listed.';
      } else {
        const next = events[0];
        p.textContent = `${events.length} upcoming events. Next: ${next.title} (${formatDayHeading(localDateKey(new Date(next.time)))}).`;
      }
      container.replaceChildren(p);
    },
    renderDetail(data, container) {
      const elements = [];

      const upcoming = upcomingEvents(data.events);
      if (!upcoming.length) {
        const none = document.createElement('p');
        none.textContent = 'No upcoming events listed.';
        elements.push(none);
      }

      for (const [dateKey, events] of groupByLocalDate(upcoming)) {
        const dayLabel = formatDayHeading(dateKey);

        pushHeading(elements, dayLabel);

        const table = document.createElement('table');
        table.innerHTML = `
          <caption>City events — ${dayLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col">Venue</th>
              <th scope="col">Time</th>
            </tr>
          </thead>
          <tbody>
            ${events.map((e) => `
              <tr>
                <th scope="row"><a href="${e.url}" target="_blank" rel="noopener noreferrer">${e.title}</a></th>
                <td>${e.venue || '—'}</td>
                <td>${e.all_day ? 'All day' : formatTime(e.time)}</td>
              </tr>
            `).join('')}
          </tbody>
        `;
        elements.push(table);
      }

      pushFetchedAt(elements, data, 'hellosouthampton.co.uk, University of Southampton and Visit Southampton');

      container.replaceChildren(...elements);
    },
  },
  live_music: {
    staleAfterHours: 36,
    dataUrl: 'data/current/live_music.json',
    renderSummary(data, container) {
      const p = document.createElement('p');
      const events = upcomingEvents(data.events);
      if (!events.length) {
        p.textContent = 'No upcoming live music listed.';
      } else {
        const next = events[0];
        p.textContent = `${events.length} upcoming gigs. Next: ${next.title} (${formatDayHeading(localDateKey(new Date(next.time)))}).`;
      }
      container.replaceChildren(p);
    },
    renderDetail(data, container) {
      const elements = [];

      const upcoming = upcomingEvents(data.events);
      if (!upcoming.length) {
        const none = document.createElement('p');
        none.textContent = 'No upcoming live music listed.';
        elements.push(none);
      }

      for (const [dateKey, events] of groupByLocalDate(upcoming)) {
        const dayLabel = formatDayHeading(dateKey);

        pushHeading(elements, dayLabel);

        const table = document.createElement('table');
        table.innerHTML = `
          <caption>Live music — ${dayLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Act / event</th>
              <th scope="col">Venue</th>
              <th scope="col">Time</th>
            </tr>
          </thead>
          <tbody>
            ${events.map((e) => `
              <tr>
                <th scope="row"><a href="${e.url}" target="_blank" rel="noopener noreferrer">${e.title}</a></th>
                <td>${formatVenue(e.venue)}</td>
                <td>${e.all_day ? 'All day' : formatTime(e.time)}</td>
              </tr>
            `).join('')}
          </tbody>
        `;
        elements.push(table);
      }

      pushFetchedAt(elements, data, 'Visit Southampton');

      container.replaceChildren(...elements);
    },
  },
  tv_radio: {
    staleAfterHours: 36,
    dataUrl: 'data/current/tv_radio.json',
    renderSummary(data, container) {
      const list = document.createElement('ul');
      const items = data.channels.map((ch) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `tv-radio.html#${channelAnchor(ch.id)}`;
        const series = upcomingSeries(ch);
        if (series.length) {
          const examples = series.slice(0, 2).map((s) => s.title).join(', ');
          const more = series.length > 2 ? ', …' : '';
          a.textContent = `${ch.name}: ${examples}${more}`;
        } else {
          a.textContent = `${ch.name}: no new series coming up`;
        }
        li.appendChild(a);
        return li;
      });
      list.replaceChildren(...items);
      container.replaceChildren(list);
    },
    renderDetail(data, container) {
      const elements = [];

      for (const ch of data.channels) {
        const heading = document.createElement('h2');
        heading.id = channelAnchor(ch.id);
        heading.textContent = ch.name;
        elements.push(heading);

        if (ch.confidence === 'low') {
          const note = document.createElement('p');
          note.textContent = 'Lower-confidence detection for this channel — worth double-checking against the broadcaster.';
          elements.push(note);
        }

        const series = upcomingSeries(ch);
        if (!series.length) {
          const p = document.createElement('p');
          p.textContent = 'No new series starting soon.';
          elements.push(p);
          continue;
        }

        const table = document.createElement('table');
        table.innerHTML = `
          <caption>${ch.name} — new series starting soon</caption>
          <thead>
            <tr>
              <th scope="col">Programme</th>
              <th scope="col">Series</th>
              <th scope="col">Starts</th>
              <th scope="col">Synopsis</th>
            </tr>
          </thead>
          <tbody>
            ${series.map((s) => `
              <tr>
                <th scope="row">${s.url ? `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a>` : s.title}</th>
                <td>${s.series_number ?? '—'}</td>
                <td>${s.start_time ? `<time datetime="${s.start_time}">${formatDayHeading(localDateKey(new Date(s.start_time)))}, ${formatTime(s.start_time)}</time>` : '—'}</td>
                <td>${s.synopsis || '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        `;
        elements.push(table);
      }

      pushFetchedAt(elements, data, 'BBC iPlayer, BBC Sounds and TVmaze');

      container.replaceChildren(...elements);
    },
  },

  football: {
    staleAfterHours: 36,
    dataUrl: 'data/current/football.json',
    renderSummary(data, container) {
      const list = document.createElement('ul');
      const ordered = data.clubs
        .map((club) => ({ club, next: upcomingFixtures(club)[0] }))
        .sort((a, b) => {
          if (!a.next && !b.next) return 0;
          if (!a.next) return 1;
          if (!b.next) return -1;
          return a.next.date < b.next.date ? -1 : a.next.date > b.next.date ? 1 : 0;
        });
      const items = ordered.map(({ club, next }) => {
        const li = document.createElement('li');
        li.textContent = next
          ? `${club.name}: vs ${next.opponent} (${next.home_away === 'home' ? 'H' : 'A'}), ${formatDayHeading(localDateKey(new Date(next.date)))}, ${formatTime(next.date)} kick-off, ${formatVenue(next.venue)}`
          : `${club.name}: no upcoming fixtures found.`;
        return li;
      });
      list.replaceChildren(...items);
      container.replaceChildren(list);
    },
    renderDetail(data, container) {
      const elements = [];

      for (const club of data.clubs) {
        pushHeading(elements, club.name);

        const statusP = document.createElement('p');
        statusP.textContent = formatClubStatus(club);
        elements.push(statusP);

        const fixtures = upcomingFixtures(club);
        if (!fixtures.length) {
          const p = document.createElement('p');
          p.textContent = 'No fixtures remaining this season.';
          elements.push(p);
        } else {
          const table = document.createElement('table');
          table.innerHTML = `
            <caption>${club.name} — remaining fixtures this season</caption>
            <thead>
              <tr>
                <th scope="col">Kick-off</th>
                <th scope="col">Opponent</th>
                <th scope="col">Venue</th>
                <th scope="col">Competition</th>
              </tr>
            </thead>
            <tbody>
              ${fixtures.map((f) => `
                <tr>
                  <th scope="row"><time datetime="${f.date}">${formatDayHeading(localDateKey(new Date(f.date)))}, ${formatTime(f.date)}</time></th>
                  <td>${f.opponent} (${f.home_away === 'home' ? 'H' : 'A'})</td>
                  <td>${formatVenue(f.venue)}</td>
                  <td>${f.competition}</td>
                </tr>
              `).join('')}
            </tbody>
          `;
          elements.push(table);
        }

        if (!club.past_results.length) {
          const p = document.createElement('p');
          p.textContent = 'No results yet this season.';
          elements.push(p);
        } else {
          const results = [...club.past_results].reverse(); // most recent first
          const table = document.createElement('table');
          table.innerHTML = `
            <caption>${club.name} — results this season</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Opponent</th>
                <th scope="col">Result</th>
                <th scope="col">Venue</th>
                <th scope="col">Competition</th>
              </tr>
            </thead>
            <tbody>
              ${results.map((r) => `
                <tr>
                  <th scope="row"><time datetime="${r.date}">${formatDayHeading(localDateKey(new Date(r.date)))}</time></th>
                  <td>${r.opponent} (${r.home_away === 'home' ? 'H' : 'A'})</td>
                  <td>${r.outcome} ${r.goals_for}–${r.goals_against}</td>
                  <td>${formatVenue(r.venue)}</td>
                  <td>${r.competition}</td>
                </tr>
              `).join('')}
            </tbody>
          `;
          elements.push(table);
        }
      }

      pushFetchedAt(elements, data, 'ESPN');

      container.replaceChildren(...elements);
    },
  },
  airport: {
    staleAfterHours: 3,
    dataUrl: 'data/current/airport.json',
    renderSummary(data, container) {
      const arrivals = upcomingFlights(data.arrivals);
      const departures = upcomingFlights(data.departures);
      const nextArrival = arrivals[0];
      const nextDeparture = departures[0];

      const countsP = document.createElement('p');
      countsP.textContent = `${arrivals.length} arrivals and ${departures.length} departures still to come today.`;

      const arrivalP = document.createElement('p');
      arrivalP.textContent = nextArrival
        ? `Next arrival: ${formatTime(nextArrival.time)} from ${nextArrival.from} (${nextArrival.flight_number}).`
        : 'No more arrivals today.';

      const departureP = document.createElement('p');
      departureP.textContent = nextDeparture
        ? `Next departure: ${formatTime(nextDeparture.time)} to ${nextDeparture.to} (${nextDeparture.flight_number}).`
        : 'No more departures today.';

      container.replaceChildren(countsP, arrivalP, departureP);
    },
    renderDetail(data, container) {
      const elements = [];

      pushHeading(elements, 'Arrivals');

      const distanceNote = document.createElement('p');
      distanceNote.textContent = "The Distance column shows how far an aircraft currently is from Southampton Airport, live-tracked for flights the board itself shows as in the air. It won't appear for every such flight — matching a flight number to its live tracking is a best-effort guess, not guaranteed for every airline.";
      elements.push(distanceNote);

      const arrivalsTable = document.createElement('table');
      arrivalsTable.innerHTML = `
        <caption>Southampton Airport — arrivals</caption>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Flight</th>
            <th scope="col">From</th>
            <th scope="col">Airline</th>
            <th scope="col">Status</th>
            <th scope="col">Distance</th>
          </tr>
        </thead>
        <tbody>
          ${upcomingFlights(data.arrivals).map((a) => `
            <tr>
              <th scope="row">${formatFlightTime(a.time)}</th>
              <td>${a.flight_number}</td>
              <td>${a.from}</td>
              <td>${a.airline}</td>
              <td>${a.status || '—'}</td>
              <td>${a.distance_miles != null ? `${a.distance_miles} miles away` : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      `;
      elements.push(arrivalsTable);

      pushHeading(elements, 'Departures');
      const departuresTable = document.createElement('table');
      departuresTable.innerHTML = `
        <caption>Southampton Airport — departures</caption>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Flight</th>
            <th scope="col">To</th>
            <th scope="col">Airline</th>
            <th scope="col">Check-in desk</th>
            <th scope="col">Status</th>
            <th scope="col">Distance</th>
          </tr>
        </thead>
        <tbody>
          ${upcomingFlights(data.departures).map((d) => `
            <tr>
              <th scope="row">${formatFlightTime(d.time)}</th>
              <td>${d.flight_number}</td>
              <td>${d.to}</td>
              <td>${d.airline}</td>
              <td>${d.check_in_desk || '—'}</td>
              <td>${d.status || '—'}</td>
              <td>${d.distance_miles != null ? `${d.distance_miles} miles away` : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      `;
      elements.push(departuresTable);

      pushHeading(elements, 'Aircraft rotations still to come today');

      const rotationsNote = document.createElement('p');
      rotationsNote.textContent = "Southampton Airport doesn't publish which aircraft flies which flight, so these pairings are inferred from the schedule — same route, landed before it took off again — not a confirmed match to a specific airframe.";
      elements.push(rotationsNote);

      const rotations = data.rotations.filter((r) => isUpcoming(r.departure_time));
      if (rotations.length) {
        const rotationsTable = document.createElement('table');
        rotationsTable.innerHTML = `
          <caption>Inferred aircraft rotations — same plane, arrival then departure</caption>
          <thead>
            <tr>
              <th scope="col">Arrives</th>
              <th scope="col">From</th>
              <th scope="col">Departs</th>
              <th scope="col">To</th>
              <th scope="col">Turnaround</th>
            </tr>
          </thead>
          <tbody>
            ${rotations.map((r) => `
              <tr>
                <th scope="row">${formatFlightTime(r.arrival_time)} ${r.arrival_flight_number}</th>
                <td>${r.arrival_from}</td>
                <td>${formatFlightTime(r.departure_time)} ${r.departure_flight_number}</td>
                <td>${r.departure_to}</td>
                <td>${formatTurnaround(r.turnaround_minutes)}</td>
              </tr>
            `).join('')}
          </tbody>
        `;
        elements.push(rotationsTable);
      } else {
        const p = document.createElement('p');
        p.textContent = 'No further aircraft rotations could be inferred from today’s schedule.';
        elements.push(p);
      }

      pushFetchedAt(elements, data, 'Southampton Airport');

      container.replaceChildren(...elements);
    },
  },
};

// The current time. Pages accept `?now=2026-12-20T12:00` to pretend it's a
// different moment, for checking how each feed behaves at awkward times.
function now() {
  const override = new URLSearchParams(window.location.search).get('now');
  if (override) {
    const d = new Date(override);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function isUpcoming(isoLike) {
  return new Date(isoLike) >= now();
}

// Whole calendar days from today (local) to the given moment — computed from
// the current date, never from a number baked in when the data was fetched.
function daysUntil(isoLike) {
  const a = new Date(`${localDateKey(now())}T00:00`);
  const b = new Date(`${localDateKey(new Date(isoLike))}T00:00`);
  return Math.round((b - a) / 86400000);
}

// "Next lunar apogee: in 3 days, Thursday 24 December at 8:37am." — or, if
// the event has already passed, says so rather than describing it as upcoming.
function orbitalEventP(label, isoDate, sep) {
  const p = document.createElement('p');
  p.textContent = isUpcoming(isoDate)
    ? `${label}: ${formatDaysUntil(daysUntil(isoDate))}${sep}${formatDayHeading(localDateKey(new Date(isoDate)))} at ${formatTime(isoDate)}.`
    : `${label}: waiting for updated data.`;
  return p;
}

// Events with a time drop off once they start; all-day events stay all day.
function upcomingEvents(events) {
  const todayKey = localDateKey(now());
  return events.filter((e) => (e.all_day ? localDateKey(new Date(e.time)) >= todayKey : isUpcoming(e.time)));
}

function upcomingSeries(channel) {
  return channel.new_series.filter((s) => !s.start_time || isUpcoming(s.start_time));
}

function upcomingFixtures(club) {
  return club.fixtures.filter((f) => isUpcoming(f.date));
}

// A flight stays listed if it's still to come, or is live-tracked and due
// within the last two hours (a late-running flight still in the air).
function upcomingFlights(flights) {
  return flights.filter((f) => isUpcoming(f.time) || (f.distance_miles != null && now() - new Date(f.time) < 2 * 3600000));
}

// Ship event still ahead: timed events by time, untimed (TBA) ones until the day ends.
function shipEventPending(event) {
  if (!event) return false;
  if (event.time) return isUpcoming(event.time);
  return event.date >= localDateKey(now());
}

// Recomputes league remaining/played from the fixtures still to come, since
// the fetched numbers go stale the moment a match kicks off.
function adjustedLeague(club) {
  const league = club.league;
  const total = club.fixtures.filter((f) => f.competition === league.competition).length;
  if (total !== league.remaining) return league; // can't reconcile — show as fetched
  const remaining = upcomingFixtures(club).filter((f) => f.competition === league.competition).length;
  return { ...league, remaining, played: league.played + (league.remaining - remaining) };
}

// Same phase maths as scripts/fetch_tides.py (tidal_cycle_info), run against
// the current moment so the spring/neap line never goes stale.
function currentTidalCycle() {
  const SYNODIC = 29.530588861;
  const refNewMoon = Date.UTC(2000, 0, 6, 18, 14);
  const age = (((now().getTime() - refNewMoon) / 86400000) % SYNODIC + SYNODIC) % SYNODIC;
  const q = SYNODIC / 4;
  const points = [[0, 'spring'], [q, 'neap'], [q * 2, 'spring'], [q * 3, 'neap'], [SYNODIC, 'spring']];
  const [offset, type] = points.reduce((best, p) => (Math.abs(p[0] - age) < Math.abs(best[0] - age) ? p : best));
  const diff = offset - age;
  const days = Math.round(Math.abs(diff));
  return { type, direction: days === 0 ? 'today' : diff > 0 ? 'until' : 'after', days };
}

function staleNote(data, hours) {
  const ageHours = (now() - new Date(data.fetched_at)) / 3600000;
  if (!hours || ageHours <= hours) return null;
  const p = document.createElement('p');
  p.className = 'stale-warning';
  p.textContent = `Warning: this data was last fetched ${Math.floor(ageHours / 24) >= 1 ? `${Math.floor(ageHours / 24)} day${Math.floor(ageHours / 24) === 1 ? '' : 's'}` : `${Math.floor(ageHours)} hours`} ago and may be out of date.`;
  return p;
}

// "bbc_one" -> "bbc-one" — used both for the overview card's per-channel
// deep links and the matching <h2 id> on the detail page.
function channelAnchor(channelId) {
  return channelId.replace(/_/g, '-');
}

function pushHeading(elements, text) {
  const heading = document.createElement('h2');
  heading.textContent = text;
  elements.push(heading);
}

function pushFetchedAt(elements, data, sourceName) {
  const fetchedAt = document.createElement('p');
  fetchedAt.className = 'fetched-at';
  fetchedAt.textContent = `Data fetched ${new Date(data.fetched_at).toLocaleString('en-GB')} from ${sourceName}.`;
  elements.push(fetchedAt);
}

// 0 -> "today", 1 -> "tomorrow", else -> "in N days".
function formatDaysUntil(daysUntil) {
  if (daysUntil === 0) return 'today';
  if (daysUntil === 1) return 'tomorrow';
  return `in ${daysUntil} days`;
}

// 12 -> "12th", 1 -> "1st", 23 -> "23rd", etc.
function ordinal(n) {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}

// Builds the "Currently 12th in the Championship having played 10
// matches, 17 remaining to play. Currently in the EFL Cup. Knocked out of
// the FA Cup." summary sentence(s) shown under each club's heading.
function formatClubStatus(club) {
  const { cups } = club;
  const league = adjustedLeague(club);
  const matchWord = (n) => (n === 1 ? 'match' : 'matches');
  const positionText = league.position != null ? `${ordinal(league.position)} in the ${league.competition}` : `in the ${league.competition}`;
  let text = `Currently ${positionText}, having played ${league.played} ${matchWord(league.played)} with ${league.remaining} remaining to play.`;

  for (const cup of cups) {
    if (cup.status === 'in_progress') {
      text += ` Currently in the ${cup.competition}.`;
    } else if (cup.status === 'knocked_out') {
      text += ` Knocked out of the ${cup.competition}.`;
    } else {
      text += ` Through in the ${cup.competition} (next round not yet scheduled).`;
    }
  }

  return text;
}

// The ship name (row header) links straight to its details page —
// CruiseMapper (specs, deck plans, itinerary) when we found an exact name
// match in its ships sitemap, otherwise a Wikipedia search as a safe
// fallback. Opens in a new tab since it navigates away from the dashboard;
// rel="noopener noreferrer" is standard practice alongside target="_blank".
function formatShipNameLink(links, shipName) {
  const url = links.cruisemapper_url || links.wikipedia_search_url;
  if (!url) return shipName;
  return `<a href="${url}" target="_blank" rel="noopener noreferrer">${shipName}</a>`;
}

function formatVenue(venue) {
  return venue || '—';
}

// Airport board rows are almost always "today", with an occasional stray
// next-day entry (e.g. an overnight aircraft's first flight out) — showing
// the day name alongside the time, same as the football fixtures table,
// means those rows read correctly without a separate day-grouped table.
function formatFlightTime(isoLike) {
  return `${formatDayHeading(localDateKey(new Date(isoLike)))}, ${formatTime(isoLike)}`;
}

function formatTurnaround(minutes) {
  return formatHoursMinutes({ hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

function formatShipTime(event) {
  if (!event) return '—';
  if (!event.time) return event.time_label || 'TBA';
  return formatTime(event.time);
}

// {hours: 12, minutes: 14} -> "12 hours 14 minutes". Words spelled out in
// full (not "hrs"/"mins") so a screen reader reads them naturally.
function formatHoursMinutes({ hours, minutes }) {
  const parts = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (minutes > 0 || hours === 0) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  return parts.join(' ');
}

function formatTimeWithSeconds(isoLike) {
  const d = new Date(isoLike);
  const seconds = d.getSeconds();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} and ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;
}

// Day length to the second, derived from sunrise/sunset (the source's day_length is only to the minute).
function formatDayLength(day) {
  const total = Math.round((new Date(day.sunset) - new Date(day.sunrise)) / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const unit = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return `${unit(hours, 'hour')} ${unit(minutes, 'minute')} ${unit(seconds, 'second')}`;
}

function formatDateTime(isoLike) {
  return new Date(isoLike).toLocaleString('en-GB', {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// data.tidal_cycle is {type: "spring"|"neap", direction: "after"|"until"|"today", days: N},
// computed from lunar phase in scripts/fetch_tides.py (an approximation —
// actual spring/neap tides can lag the astronomical moon phase by a day
// or two).
function formatTidalCycle(cycle) {
  if (cycle.direction === 'today') {
    return `${cycle.type === 'spring' ? 'Spring' : 'Neap'} tide today`;
  }
  const dayWord = cycle.days === 1 ? 'day' : 'days';
  return `${cycle.days} ${dayWord} ${cycle.direction} ${cycle.type} tide`;
}

// The weather source's own "current" reading is a snapshot from whenever
// the fetch last ran (up to an hour stale, longer if a workflow run is
// late/skipped) — e.g. still showing an 8am reading at 2pm. `hourly` covers
// the same fetch out to 48h ahead on an hourly grid, so picking the entry
// for the hour we're actually in gives an always-current reading between
// fetches without needing to fetch any more often.
function currentHourlyReading(hourly) {
  const current_time = now();
  let current = hourly[0];
  for (const h of hourly) {
    if (new Date(h.time) > current_time) break;
    current = h;
  }
  return current;
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Groups entries (already in chronological order) by the LOCAL calendar
// date they fall on, so the detail page can render one table per day —
// far fewer rows to page through with a screen reader than one long
// table. Reads the date via Date getters (not string-slicing the "time"
// field) so it's correct regardless of whether "time" is a naive local
// string (weather) or a UTC "Z" string (tides) — string-slicing a UTC
// timestamp would occasionally put a late-evening/early-morning event
// under the wrong day once converted to local time.
function groupByLocalDate(items) {
  const groups = new Map();
  for (const item of items) {
    const dateKey = localDateKey(new Date(item.time));
    if (!groups.has(dateKey)) groups.set(dateKey, []);
    groups.get(dateKey).push(item);
  }
  return groups;
}

function formatDayHeading(dateKey) {
  return new Date(`${dateKey}T00:00`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

// e.g. "07:05" -> "7:05am", "20:00" -> "8pm", "00:00" -> "12am". Exact
// minute, not rounded to the nearest hour — but skips a redundant ":00"
// when a time happens to land exactly on the hour.
function formatTime(isoLike) {
  const d = new Date(isoLike);
  const hour = d.getHours();
  const period = hour < 12 ? 'am' : 'pm';
  const hour12 = hour % 12 || 12;
  const minute = d.getMinutes();
  if (minute === 0) return `${hour12}${period}`;
  return `${hour12}:${String(minute).padStart(2, '0')}${period}`;
}

async function loadFeedData(feedName) {
  const res = await fetch(FEEDS[feedName].dataUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function initOverviewCards() {
  const cards = document.querySelectorAll('[data-feed]');
  for (const card of cards) {
    const feedName = card.dataset.feed;
    const feed = FEEDS[feedName];
    const summaryEl = card.querySelector('.card-summary');
    if (!feed || !summaryEl) continue;
    try {
      const data = await loadFeedData(feedName);
      feed.renderSummary(data, summaryEl);
    } catch (err) {
      summaryEl.textContent = 'Unable to load right now.';
    }
  }
}

async function loadAndRenderDetail(feedName, container) {
  const feed = FEEDS[feedName];
  if (!feed) return;
  try {
    const data = await loadFeedData(feedName);
    feed.renderDetail(data, container);
    const note = staleNote(data, feed.staleAfterHours);
    if (note) container.prepend(note);
  } catch (err) {
    container.textContent = 'Unable to load this data right now.';
  }
}

// Opt-in per page: a page whose data changes fast enough within a day to be
// worth manually refreshing (e.g. airport gate/boarding status) adds a
// `<button data-refresh-feed>` before its data-feed-detail container; pages
// without one (most feeds, which only change a few times a day) just don't
// get a button. Returns a reload function for the page's detail container (a
// no-op if there isn't one), so initAutoRefresh can re-run just the data
// load without re-attaching the refresh button's click listener every time.
function initDetailPage() {
  const container = document.querySelector('[data-feed-detail]');
  if (!container) return async () => {};
  const feedName = container.dataset.feedDetail;
  const reload = () => loadAndRenderDetail(feedName, container);

  reload();

  const refreshButton = document.querySelector('[data-refresh-feed]');
  if (refreshButton) {
    refreshButton.addEventListener('click', async () => {
      const originalText = refreshButton.textContent;
      refreshButton.disabled = true;
      refreshButton.textContent = 'Refreshing…';
      await reload();
      refreshButton.textContent = originalText;
      refreshButton.disabled = false;
    });
  }

  return reload;
}

// A tab left open across a fetch cycle (e.g. opened on the 19th, still open
// on the 22nd) otherwise keeps showing whatever was fetched on load until
// the user manually reloads. Re-fetching whenever the tab regains
// visibility — switched back to, or restored from the back/forward cache
// after the browser was reopened — covers that without polling in the
// background while the page is out of view (which could otherwise pull the
// rug from under someone reading it, or announce unrequested changes into a
// screen reader's aria-live region).
function initAutoRefresh(reloadDetail) {
  let refreshing = false;
  async function refreshIfVisible() {
    if (document.visibilityState !== 'visible' || refreshing) return;
    refreshing = true;
    try {
      await Promise.all([initOverviewCards(), reloadDetail()]);
    } finally {
      refreshing = false;
    }
  }
  document.addEventListener('visibilitychange', refreshIfVisible);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshIfVisible();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initOverviewCards();
  const reloadDetail = initDetailPage();
  initAutoRefresh(reloadDetail);
});
