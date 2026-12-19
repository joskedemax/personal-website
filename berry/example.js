/* The example family, as the app's own example (App/Demo.swift): Sam and Noor, a client visit to Berlin.
   Everything counts from today, so the page is right on any day of the year.
   What hangs where follows the app's rules (RadarBook in Radar.swift, Think.swift in RadarCore), written out for this one family. */
(function (root) {
  'use strict';
  const PARTNER = 'Dorien';

  function example(now) {
    const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const date = (n) => new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + n);
    const until = (d) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(t0.getFullYear(), t0.getMonth(), t0.getDate())) / 864e5);
    const word = (d, o) => d.toLocaleDateString('en-GB', o);
    const full = (d) => `${d.getDate()} ${word(d, { month: 'long' })}`;
    const say = (n) => 'on ' + (n < 7 ? word(date(n), { weekday: 'long' }) : full(date(n)));
    const relative = (n) => n < 0 ? 'now' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 21 ? `in ${n} days` : `in ${Math.floor(n / 7)} weeks`;
    const month0 = (() => { const d = date(35); return new Date(d.getFullYear(), d.getMonth(), 1); })();
    const month = (n) => new Date(month0.getFullYear(), month0.getMonth() + n, 1);
    const months = (d, from) => (d.getFullYear() - from.getFullYear()) * 12 + d.getMonth() - from.getMonth();
    // Every horizon starts where the one before it ends, so nothing is ever in two places.
    const place = (at) => { if (at < 7) return [0, at]; if (at < 35) return [1, Math.floor((at - 7) / 7)]; const m = months(date(at), month0); return m < 5 ? [2, Math.max(0, m)] : null; };
    const span = (a, b) => `${a.getMonth() === b.getMonth() ? a.getDate() : full(a)} to ${full(b)}`;

    const H = [
      { name: 'Days', sky: [0, 1.2], stops: Array.from({ length: 7 }, (_, i) => ({
        loud: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${word(date(i), { weekday: 'short' })} ${date(i).getDate()}`,
        when: i < 2 ? `${word(date(i), { weekday: 'long' })}, ${full(date(i))}` : `In ${i} days` })) },
      { name: 'Weeks', sky: [1.4, 2.6], stops: Array.from({ length: 4 }, (_, i) => ({ loud: i ? `In ${i + 1} weeks` : 'In a week', when: span(date(7 * i + 7), date(7 * i + 13)) })) },
      { name: 'Months', sky: [2.8, 4], stops: Array.from({ length: 5 }, (_, i) => { const n = months(month(i), t0); return { loud: word(month(i), { month: 'long' }), when: n <= 1 ? 'Next month' : `In ${n} months` }; }) },
    ];
    for (const o of H) for (const s of o.stops) { s.planned = []; s.berries = []; }

    // The two school holidays get the name of their season.
    const season = (d) => ['Winter break', 'Spring break', 'Spring break', 'Easter break', 'Easter break', 'Summer holiday', 'Summer holiday', 'Summer holiday', 'Autumn break', 'Autumn break', 'Autumn break', 'Winter break'][d.getMonth()];
    const first = season(date(6)), second = season(date(55)) === first ? 'A week away' : season(date(55));

    /* What is planned: it only happens. `about` may depend on a berry: a trip says whether Dorien knows. */
    const planned = [];
    const plan = (at, minutes, what, about) => planned.push({ at, minutes, what, about });
    plan(0, 16 * 60 + 45, 'Sam, basketball', '16:45 to 18:00, yours');
    plan(1, 15 * 60 + 20, 'Noor, drawing class', `15:20 to 17:00, ${PARTNER} goes, you pick up`);
    plan(4, 12 * 60, 'Birthday party', '12:00');
    plan(4, 12 * 60 + 1, 'Sam, gymnastics', '12:00, yours');
    plan(6, 0, first, '2 weeks, booked');
    plan(6, 19 * 60, 'Concert', '19:00');
    plan(8, 9 * 60, 'School photographer', '09:00');
    plan(10, 0, 'Client visit Berlin', (is) => `3 days, ${is('tell-berlin') === 'done' ? `${PARTNER} knows` : 'not told'}`);
    plan(11, 18 * 60, 'School show', '18:00');
    plan(37, 0, 'Conference Lisbon', (is) => `3 days, ${is('tell-lisbon') === 'done' ? `${PARTNER} knows` : 'not told'}`);
    plan(55, 0, second, (is) => `One week, ${{ done: 'decided', gone: 'home' }[is('plan')] || 'open'}`);
    planned.sort((a, b) => a.at - b.at || a.minutes - b.minutes);
    for (const p of planned) { const q = place(p.at); if (q) H[q[0]].stops[q[1]].planned.push(p); }

    /* What needs you hangs on the day to do it, not on the day itself. A day that has passed becomes today. */
    const hang = (id, at, what, about, done, skip, isDone) => {
      const q = place(Math.max(0, at)); if (!q) return;
      H[q[0]].stops[q[1]].berries.push({ id, h: q[0], i: q[1], what, about, done, skip, isDone: !!isDone });
    };
    // First what needs a decision or a word with Dorien: trips, clashes, holidays.
    hang('tell-berlin', 10 - 10, `Tell ${PARTNER} about Client visit Berlin`, `You leave ${say(10)}`, `${PARTNER} knows about Client visit Berlin`, 'Nothing to tell');
    hang('away', 10 - 7, `Away during ${first}`, `Client visit Berlin, ${full(date(10))}`, `${first} is sorted`, 'Not a problem');
    hang('gym', 11 - 7, 'Who does Sam, gymnastics?', `${full(date(11))}, you are away`, 'Sam, gymnastics is covered', 'No cover needed');
    hang('show', 11 - 7, 'School show without you', `${full(date(11))}, you are away`, 'School show is sorted', 'No clash');
    hang('tell-lisbon', 37 - 10, `Tell ${PARTNER} about Conference Lisbon`, `You leave ${say(37)}`, `${PARTNER} knows about Conference Lisbon`, 'Nothing to tell');
    hang('plan', 55 - 56, `Plan ${second === 'A week away' ? 'a week away' : second}`, `It starts ${say(55)}`, `${second} is planned`, 'Staying home');

    // Then what Berry thinks of by itself, the soonest to do first.
    const thoughts = [];
    const think = (id, on, lead, what, name, done, skip) => { const due = Math.max(0, on - lead); if (on >= 0 && due < 160) thoughts.push({ id, due, on, what, about: `${name}, ${relative(on)}`, done, skip }); };
    think('ids', 6, 42, 'Are the ID cards still valid?', first, 'The cards are fine', 'No cards needed');
    think('sitter', 6, 14, 'A babysitter', 'Concert', 'The babysitter is asked', 'No babysitter needed');
    think('present', 4, 2, 'A present for the party', 'Birthday party', 'The present is ready', 'No present needed');
    think('outfit', 11, 3, 'An outfit for the show', 'School show', 'The outfit is ready', 'No outfit needed');
    // Some things are in no calendar at all: children grow, and the year turns.
    const next = (m, d) => { const y = t0.getFullYear(), day = new Date(y, m - 1, d); return until(day >= t0 ? day : new Date(y + 1, m - 1, d)); };
    const mothers = (() => { const of = (y) => { const f = new Date(y, 4, 1); return new Date(y, 4, 1 + (7 - f.getDay()) % 7 + 7); }; const y = t0.getFullYear(); return until(of(y) >= t0 ? of(y) : of(y + 1)); })();
    think('christmas', next(12, 25), 21, 'Christmas presents', 'Christmas', 'The presents are ready', 'No presents this year');
    think('valentine', next(2, 14), 5, `Something for ${PARTNER}`, 'Valentine', 'It is ready', 'Not this year');
    think('sint', next(12, 6), 21, 'Presents for Sinterklaas', 'Sinterklaas', 'The presents are ready', 'No presents this year');
    think('mothers', mothers, 7, 'Something for Mother\u2019s Day', 'Mother\u2019s Day', 'It is ready', 'Not this year');
    think('spring', next(4, 1), 14, 'Do the summer shoes fit?', 'Warmer days', 'Shoes are sorted', 'They still fit');
    think('autumn', next(10, 15), 14, 'Do the winter coats fit?', 'Colder days', 'Coats are sorted', 'They still fit');
    think('supplies', next(9, 1), 14, 'School supplies', 'School starts', 'The bags are ready', 'Nothing needed');
    think('teachers', next(6, 30), 10, 'A present for the teachers', 'Last day of school', 'The presents are ready', 'No presents this year');
    think('hobbies', next(6, 15), 14, 'Sign up for next year\u2019s hobbies', 'Clubs fill up', 'Everybody is signed up', 'Nothing to sign up for');
    thoughts.sort((a, b) => a.due - b.due || a.on - b.on);
    for (const t of thoughts) hang(t.id, t.due, t.what, t.about, t.done, t.skip);

    // What is taken care of stays in sight as a ring, on the day it was for.
    hang('booked', 6, `Book ${first}`, `It starts ${say(6)}`, `${first} is booked`, 'Staying home', true);
    return H;
  }
  if (typeof module !== 'undefined') module.exports = example; else root.berryExample = example;
})(this);
