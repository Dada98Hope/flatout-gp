/* Flat Out - money, gambling and people.
   - the bookmaker: bet on your own race, at odds with a house edge
   - errands before practice: pay for small edges, some with risks
   - meetings: one per weekend (two in winter) to work on a relationship
   - winter investments, loans to friends, a moneylender, and life insurance
   It hooks into the core game by wrapping a few functions. */
(function () {
  const U = GP.U;
  const nm = (id) => { const d = GP.drv(id); return d ? d.name : 'someone'; };
  const myT = () => GP.me().teamId;
  const P = () => GP.S.player;
  const gamble = (won, lost) => { const g = (P().gamble = P().gamble || { bets: 0, won: 0, net: 0 }); g.bets++; if (won) g.won++; g.net += won - lost; };
  const spend = (n) => { P().money -= n; };
  /* the paddock charges a famous man more */
  GP.price = (base) => (base ? Math.round(base * (1 + (GP.S ? P().rep : 0) / 60) / 50) * 50 : 0);

  /* ================= THE BOOKMAKER ================= */
  const EDGE = 0.8; // the bookmaker keeps a fifth
  GP.BET_MARKETS = [
    { k: 'win', name: 'Win', sub: 'Take the chequered flag first' },
    { k: 'podium', name: 'Podium', sub: 'Finish in the top three' },
    { k: 'points', name: 'Points', sub: 'Finish in the top six' },
    { k: 'mate', name: 'Beat team-mate', sub: 'Finish ahead of him, or finish when he does not' },
    { k: 'finish', name: 'Finish', sub: 'See the flag at all' },
  ];
  GP.BET_STAKES = [100, 250, 500, 1000];

  /* What the bookmaker thinks: he knows the grid and the cars, not your setup or the weather on Sunday */
  GP.betOdds = function () {
    const S = GP.S, w = S.wk, me = GP.me(), t = GP.myTeam();
    if (!w || !w.grid || !t) return null;
    const g = w.grid.indexOf('P') + 1;
    if (!g) return null;
    // fitted to thousands of simulated races
    const e = 0.8 * g + 0.2 * GP.expectedPos(me);
    const fin = U.clamp(0.98 * (t.relia / 85) - GP.track(w.trackId).danger * 0.1, 0.6, 0.93);
    const curve = (a, sc) => fin / (1 + Math.exp((e - a) / sc));
    const mate = GP.mate();
    const mg = mate ? w.grid.indexOf(mate.id) + 1 : 0;
    const p = {
      win: curve(1.75, 0.9), podium: curve(4.25, 1.1), points: curve(7.5, 1.3), finish: fin,
      mate: mg ? U.clamp(0.46 + (mg - g) * 0.045, 0.1, 0.9) : 0,
    };
    const odds = {};
    Object.keys(p).forEach((k) => { if (p[k] >= 0.02) odds[k] = U.clamp(Math.round(EDGE / p[k] * 10) / 10, 1.05, 40); }); // he won't take silly bets
    return odds;
  };

  GP.placeBet = function (mkt, stake) {
    const w = GP.S.wk, odds = GP.betOdds();
    if (!odds || w.bet || !odds[mkt] || P().money < stake) return;
    spend(stake);
    w.bet = { mkt, stake, odds: odds[mkt] };
    GP.save();
  };

  /* ================= ERRANDS BEFORE PRACTICE ================= */
  const fl = (k, v = true) => { GP.S.wk.flags[k] = v; };
  GP.SERVICES = [
    { id: 'crewbonus', name: 'Cash bonus for the crew', cost: 400, tags: ['+Crew'], text: 'An envelope for the mechanics, handed over in the transporter.', fx: () => { const g = U.ri(4, 12); GP.adj('mech', myT(), g, 'a cash bonus'); return g > 9 ? 'They are delighted. Somebody makes you a cup of tea.' : 'They take it, a little embarrassed.'; } },
    { id: 'test', name: 'Hire the circuit on Friday morning', cost: 700, tags: ['+One practice run'], text: 'An extra run before practice. The usual risks apply.', fx: () => { GP.S.wk.runsLeft++; return 'One more run on the setup sheet.'; } },
    { id: 'fuel', name: 'A special fuel blend', cost: 500, tags: ['+Pace', '-Reliability'], text: 'A chemist in Milan swears by it. So does his last customer, mostly.', fx: () => { fl('fuel'); return 'The engine note goes up half an octave.'; } },
    { id: 'qtyres', name: 'A fresh set of tyres for qualifying', cost: 450, tags: ['+Qualifying pace'], text: 'Scrubbed in and kept in a warm room until you need them.', fx: () => { fl('qtyres'); return 'Four new covers, stencilled with your number.'; } },
    { id: 'physio', name: 'A physio and a quiet hotel', cost: 300, tags: ['+Rested'], text: 'Out of the circuit hotel and away from the bar.', fx: () => { fl('rested'); return 'You sleep properly for the first time this month.'; } },
    { id: 'claret', name: 'A case of claret for the boss', cost: 350, tags: ['+Boss', '~He may not drink'], text: 'A good year, delivered to the motorhome.', fx: () => { if (U.chance(0.2)) return 'He does not drink. He gives it to the mechanics.'; const g = U.ri(3, 10); GP.adj('boss', myT(), g, 'a case of claret'); return 'He opens a bottle on the spot.'; } },
    { id: 'press', name: 'Lunch with the Gazette\'s motoring editor', cost: 250, tags: ['+Reputation'], text: 'Oysters, gossip and a long expense account.', fx: () => { const g = U.ri(1, 4); GP.adj('rep', 0, g, 'a good lunch'); return g >= 3 ? 'A glowing profile runs on Saturday.' : 'He mentions you in paragraph nine.'; } },
    { id: 'spy', name: 'Buy a rival mechanic\'s setup notes', cost: 650, tags: ['+Setup feedback', '~You may be caught'], text: 'A man in overalls, a brown envelope, no questions.', fx: () => { fl('notes'); const t = U.pick(GP.S.teams.filter((x) => x.id !== myT())); if (U.chance(0.18)) { GP.adj('boss', t.id, -15, 'you bought his notes'); GP.adj('rep', 0, -3, 'caught spying'); return `Useful notes. Unfortunately ${t.boss} of ${t.name} finds out who bought them.`; } return `Useful notes from the ${t.name} garage. Nobody saw a thing.`; } },
    { id: 'marshals', name: 'Pay for extra marshals at the worst corner', cost: 800, tags: ['+Safer crashes'], text: 'Fire extinguishers, a doctor and six men who know what to do.', fx: () => { fl('marshals'); GP.racers().filter((d) => d.safety).forEach((d) => GP.adj('drv', d.id, 3, 'you paid for marshals')); return 'The safety campaigners notice. So, perhaps, will whoever crashes there.'; } },
  ];

  /* ---------- many more errands ---------- */
  const mate = () => GP.mate();
  const earn = (n) => { P().money += n; };
  GP.SERVICES.push(
    { id: 'masseur', name: 'A Swedish masseur', cost: 250, tags: ['+Rested'], text: 'Strong hands, no conversation, and a smell of liniment that lasts until Sunday.', fx: () => { fl('rested'); return 'You sleep like a child.'; } },
    { id: 'early', name: 'An early night, alone', cost: 0, tags: ['~Rested, if you can sleep'], text: 'No bar, no cards, no telephone. Just the hotel ceiling.', fx: () => { if (U.chance(0.55)) { fl('rested'); return 'Nine hours. You wake up a new man.'; } return 'You lie awake replaying the first corner. Nothing gained.'; } },
    { id: 'doctor', name: 'The circuit doctor', cost: 200, tags: ['+Clears tiredness and hangovers'], text: 'A stethoscope, a tonic and a lecture on cigarettes.', fx: () => { const w = GP.S.wk.flags; const had = w.tired || w.hangover || w.shaken; w.tired = false; w.hangover = false; w.shaken = false; return had ? 'Whatever he gave you works. You feel human again.' : 'A clean bill of health, and a bill.'; } },
    { id: 'walk', name: 'Walk the circuit at dawn', cost: 0, tags: ['+Focus in qualifying', '-Tired'], text: 'Mist on the track, a notebook, every bump and braking marker.', fx: () => { fl('focused'); fl('tired'); return 'You know every inch of it. You also had four hours of sleep.'; } },
    { id: 'photos', name: 'Aerial photographs of the circuit', cost: 400, tags: ['+Setup feedback', '+Focus in qualifying'], text: 'A man with a light aircraft and a camera. The lines look different from up there.', fx: () => { fl('notes'); fl('focused'); return 'You spread them across the hotel bed and see the circuit as a whole.'; } },
    { id: 'local', name: 'A local driver shows you the lines', cost: 400, tags: ['+Setup feedback', '+Racecraft'], text: 'He has raced here since before the war and knows where the road cheats.', fx: () => { fl('notes'); P().xp.craft += 1; return 'Three secrets you will not share with anyone.'; } },
    { id: 'forecaster', name: 'A weather man from the airfield', cost: 200, tags: ['+Know the race-day weather for certain'], text: 'Barometers, balloons and a pipe. He is never wrong, he says.', fx: () => { const w = GP.S.wk; w.forecastSure = true; return w.rainR ? 'He is certain: rain on race day.' : 'He is certain: dry on race day.'; } },
    { id: 'tyrefitter', name: 'Tip the tyre company\'s fitter', cost: 300, tags: ['+Qualifying pace'], text: 'The best set of the batch, and pressures set by a man who knows.', fx: () => { fl('qtyres'); return 'Your name is chalked on the best set in the truck.'; } },
    { id: 'qengine', name: 'A hand-built engine for qualifying', cost: 900, tags: ['+Big qualifying pace'], text: 'Built for one lap. Taken out again before the race.', fx: () => { fl('softTyres'); return 'It screams. Do not ask it to last.'; } },
    { id: 'gearbox', name: 'A freshly rebuilt gearbox', cost: 700, tags: ['+Reliability in the race'], text: 'Flown in overnight from the factory, with new bearings throughout.', fx: () => { fl('relia', (GP.S.wk.flags.relia || 0) + 8); return 'Every gear clicks home like a rifle bolt.'; } },
    { id: 'plugs', name: 'New plugs, points and a magneto', cost: 250, tags: ['+Reliability in the race'], text: 'The small things that stop a car on the last lap.', fx: () => { fl('relia', (GP.S.wk.flags.relia || 0) + 4); return 'Fresh plugs and a new magneto. The engine note sharpens.'; } },
    { id: 'extramech', name: 'Hire an extra mechanic', cost: 450, tags: ['+Reliability in the race', '+Crew'], text: 'A good man borrowed from another team for the weekend. No questions asked.', fx: () => { fl('relia', (GP.S.wk.flags.relia || 0) + 3); GP.adj('mech', myT(), 3, 'an extra pair of hands'); return 'The crew are glad of the help.'; } },
    { id: 'helmet', name: 'A new helmet and goggles', cost: 300, tags: ['+Crashes are less likely to hurt'], text: 'A lighter shell from a saddler in London, and goggles that do not mist.', fx: () => { fl('marshals'); return 'Lighter, stronger and a better fit.'; } },
    { id: 'scrutineer', name: 'An envelope for the scrutineer', cost: 500, tags: ['+Engine power', '-Reliability', '~You may be caught'], text: 'He will not look too closely at the engine. For a price.', fx: () => { if (U.chance(0.15)) { GP.adj('rep', 0, -4, 'caught bribing a scrutineer'); GP.adj('boss', myT(), -6, 'a bribery scandal'); return 'He takes the money and reports you anyway. The newspapers love it.'; } fl('engine'); return 'He signs the sheet without lifting the bonnet.'; } },
    { id: 'filmcrew', name: 'Let a film crew mount a camera', cost: 0, tags: ['+\u00a3500', '+Reputation', '-Reliability'], text: 'A heavy camera bolted to the tail. They pay well for the footage.', fx: () => { earn(500); GP.adj('rep', 0, 1, 'film footage'); fl('relia', (GP.S.wk.flags.relia || 0) - 5); return '\u00a3500 in cash, and an extra twenty pounds on the back of the car.'; } },
    { id: 'magazine', name: 'Tell your story to a magazine', cost: 0, tags: ['+\u00a3300', '+Reputation', '-Boss (a little)'], text: 'Four pages, photographs, and a writer who wants the gossip.', fx: () => { earn(300); GP.adj('rep', 0, 2, 'a magazine profile'); GP.adj('boss', myT(), -2, 'talked to the press'); return 'You say a little too much about the team. The boss reads it.'; } },
    { id: 'cap', name: 'Wear a sponsor\'s cap all weekend', cost: 0, tags: ['+\u00a3400', '-Reputation (a little)'], text: 'A loud cap from a motor-oil company. Purists wince.', fx: () => { earn(400); GP.adj('rep', 0, -1, 'a garish sponsor\'s cap'); return 'Paid. The old guard mutter about commercialism.'; } },
    { id: 'hospital', name: 'Sign autographs at the children\'s hospital', cost: 0, tags: ['+Reputation', '-Tired'], text: 'An afternoon on the wards with a box of programmes and a pen.', fx: () => { GP.adj('rep', 0, 3, 'the children\'s hospital'); fl('tired'); return 'The best afternoon of the season. You are exhausted.'; } },
    { id: 'champagne', name: 'Champagne for the press tent', cost: 350, tags: ['+Reputation'], text: 'Two cases, opened before lunch. Journalists remember who poured.', fx: () => { const g = U.ri(2, 4); GP.adj('rep', 0, g, 'champagne for the press'); return g > 3 ? 'Glowing reports in every paper.' : 'Warm words, here and there.'; } },
    { id: 'bossdinner', avail: () => !!myT(), name: 'Dinner with your team boss', cost: 300, tags: ['+Boss'], text: 'The best restaurant in town, and two hours of his opinions.', fx: () => { const g = U.ri(4, 9); GP.adj('boss', myT(), g, 'dinner together'); return g > 7 ? 'He talks about next year as if you will be there.' : 'Pleasant. He lets you pay.'; } },
    { id: 'rivaltea', avail: () => GP.S.teams.length > 1, name: 'Tea with a rival team\'s boss', cost: 200, tags: ['+Another boss', '-Your boss (a little)'], text: 'A quiet table in the hotel garden. People will notice.', fx: () => { const t = U.pick(GP.S.teams.filter((x) => x.id !== myT())); GP.adj('boss', t.id, U.ri(5, 10), 'tea in the garden'); if (myT()) GP.adj('boss', myT(), -2, 'seen with a rival boss'); return `${t.boss} of ${t.name} is charming. Your own boss saw you.`; } },
    { id: 'nightout', name: 'A night on the town with the drivers', cost: 150, tags: ['+Friends', '~Hangover'], text: 'Dinner, a casino and a fountain at three in the morning.', fx: () => { GP.racers().filter((d) => !d.isPlayer).sort(() => Math.random() - 0.5).slice(0, 3).forEach((d) => GP.adj('drv', d.id, U.ri(2, 5), 'a night out')); if (U.chance(0.45)) { fl('hangover'); return 'A great night. A terrible morning.'; } return 'A great night, and somehow you feel fine.'; } },
    { id: 'shared', avail: () => !!mate(), name: 'Share notes with your team-mate', cost: 0, tags: ['+Setup feedback', '-He gets quicker too'], text: 'Two sets of laps on one sheet of paper.', fx: () => { fl('mateNotes', (GP.S.wk.flags.mateNotes || 0) + 1); fl('mateBoost'); GP.adj('drv', mate().id, 3, 'shared notes'); return 'You both find something.'; } },
    { id: 'charm', name: 'A lucky charm from the gate', cost: 50, tags: ['~Who knows?'], text: 'An old woman at the paddock gate. A horseshoe, a medal, a look.', fx: () => { if (U.chance(0.35)) { fl('focused'); return 'You feel strangely calm. Focus in qualifying.'; } return 'You put it in your overalls pocket. It does nothing obvious.'; } },
  );
  /* three errands a weekend, never last weekend's three again, and only ones that make sense */
  GP.svcPick = function () {
    const S = GP.S, last = S.lastSvc || [];
    let pool = GP.SERVICES.filter((s) => (!s.avail || s.avail()) && !last.includes(s.id));
    if (pool.length < 3) pool = GP.SERVICES.filter((s) => !s.avail || s.avail());
    const pick = U.shuffle(pool.map((s) => s.id)).slice(0, 3);
    S.lastSvc = pick;
    return pick;
  };

  GP.buyService = function (id) {
    const w = GP.S.wk, s = GP.SERVICES.find((x) => x.id === id);
    if (!w || !s || (w.bought || []).length || P().money < GP.price(s.cost) || !GP.myTeam()) return;
    spend(GP.price(s.cost));
    (w.bought = w.bought || []).push(id);
    (w.svcRes = w.svcRes || {})[id] = s.fx();
    GP.save();
  };

  /* ================= MEETINGS ================= */
  GP.SOCIAL = {
    drv: [
      { k: 'dinner', label: 'Buy him dinner', cost: 200, tags: (d) => ['+Him', ...(d.rel < -30 ? ['~He may not come'] : [])],
        fx: (d) => { if (d.rel < -30 && U.chance(0.45)) { GP.adj('drv', d.id, -2, 'stood you up'); return `${d.name} never turns up. You eat alone.`; } const g = U.ri(4, 11); GP.adj('drv', d.id, g, 'dinner together'); return g > 8 ? 'A long evening. You find you like each other.' : 'Pleasant enough. He lets you pay.'; } },
      { k: 'walk', label: 'Walk the circuit together', cost: 0, tags: () => ['+Him', '-Tired'],
        fx: (d) => { GP.adj('drv', d.id, U.ri(3, 7), 'walked the circuit together'); if (GP.S.wk && GP.S.screen === 'paddock') GP.S.wk.flags.tired = true; return 'Two hours of braking points and old stories.'; } },
      { k: 'loan', label: 'Lend him money', cost: 500, tags: () => ['+Him', '~Paid back in winter?'],
        fx: (d) => { GP.adj('drv', d.id, U.ri(10, 16), 'you lent him money'); (P().loans = P().loans || []).push({ d: d.id, amt: 500, y: GP.S.year }); return `${d.name} promises to pay you back at the end of the season. With interest, he says.`; } },
      { k: 'needle', label: 'Needle him in the press', cost: 0, tags: () => ['+Reputation', '-Him'],
        fx: (d) => { GP.adj('drv', d.id, -U.ri(8, 14), 'you needled him in the press'); GP.adj('rep', 0, U.ri(1, 3), 'a sharp quote'); return 'The Gazette prints every word.'; } },
      { k: 'truce', label: 'Offer a truce', cost: 0, when: (d) => d.rel <= -25, tags: () => ['~Him'],
        fx: (d) => { if (U.chance(0.5)) { GP.adj('drv', d.id, 18, 'accepted a truce'); return 'He takes your hand. It is a start.'; } GP.adj('drv', d.id, -6, 'laughed at your truce'); return 'He laughs in your face, in front of his mechanics.'; } },
    ],
    boss: [
      { k: 'claret', label: 'Send a case of claret', cost: 400, tags: () => ['+Boss'],
        fx: (t) => { GP.adj('boss', t.id, U.ri(3, 9), 'a case of claret'); return 'A short, warm note comes back.'; } },
      { k: 'raise', label: 'Ask for a pay rise', cost: 0, when: (t) => t.id === myT() && P().contract && !GP.S.sf.raise, tags: () => ['~Salary', '~Boss'],
        fx: (t) => { GP.S.sf.raise = true; const ch = U.clamp(0.12 + t.rel / 120 + P().rep / 250, 0.05, 0.8); if (U.chance(ch)) { const c = P().contract; const old = c.salary; c.salary = Math.round(c.salary * U.r(1.15, 1.3) / 50) * 50; return `"Fine. But I want results." Your salary goes from ${U.money(old)} to ${U.money(c.salary)}.`; } GP.adj('boss', t.id, -8, 'you asked for more money'); return '"Win something first." The door closes rather firmly.'; } },
      { k: 'push', label: 'Demand a faster car', cost: 0, when: (t) => t.id === myT() && !GP.S.sf.push, tags: () => ['~Car', '-Boss'],
        fx: (t) => { GP.S.sf.push = true; if (U.chance(0.5)) { const k = U.pick(['power', 'handling']); const g = GP.devPush(t, k, 2); GP.adj('boss', t.id, -3, 'you pushed him'); return g ? `He grumbles, then signs off a new part: ${k === 'power' ? 'engine' : 'chassis'} +${g}.` : 'He grumbles and asks the engineers. They find nothing.'; } GP.adj('boss', t.id, -9, 'you made demands'); return '"Drive the car you have." He is not pleased.'; } },
      { k: 'talk', label: 'Talk about next season', cost: 0, when: (t) => t.id !== myT(), tags: () => ['+Him', '~Your boss may hear'],
        fx: (t) => { GP.adj('boss', t.id, U.ri(4, 10), 'talked about next season'); if (myT() && U.chance(0.3)) { GP.adj('boss', myT(), -10, 'seen with a rival boss'); return 'Promising. But your own boss hears about it by the evening.'; } return 'He listens carefully. Nothing promised.'; } },
    ],
    crew: [
      { k: 'round', label: 'Buy the crew a round', cost: 150, tags: () => ['+Crew'],
        fx: (t) => { GP.adj('mech', t.id, U.ri(3, 8), 'you bought a round'); return 'Beer and stories in the transporter.'; } },
      { k: 'work', label: 'An evening in the workshop', cost: 0, tags: () => ['+Crew', '+Feedback', '-Tired'],
        fx: (t) => { GP.adj('mech', t.id, U.ri(3, 6), 'you helped in the workshop'); P().xp.feedback += 1; if (GP.S.wk && GP.S.screen === 'paddock') GP.S.wk.flags.tired = true; return 'You come away with oil under your nails and a better idea of the car.'; } },
    ],
  };
  GP.canMeet = () => GP.S && !GP.viewOnly && !GP.S.over && GP.S.screen !== 'race' && (GP.S.socialLeft || 0) > 0;
  GP.openMeet = function (arg) {
    if (!GP.canMeet() || GP.S.modal) return;
    const [type, id] = arg.split(':');
    GP.S.modal = { kind: 'social', type, id };
  };
  GP.meetTarget = (m) => (m.type === 'drv' ? GP.drv(m.id) : GP.team(m.id));
  GP.meetOptions = (m) => { const tg = GP.meetTarget(m); return GP.SOCIAL[m.type].filter((o) => !o.when || o.when(tg)); };
  GP.doMeet = function (k) {
    const m = GP.S.modal;
    if (!m || m.kind !== 'social' || m.result) return;
    const o = GP.meetOptions(m).find((x) => x.k === k);
    if (!o || P().money < GP.price(o.cost)) return;
    spend(GP.price(o.cost));
    GP.S.socialLeft--;
    m.result = o.fx(GP.meetTarget(m));
    GP.save();
  };

  /* ================= GAMBLING IN THE PADDOCK ================= */
  GP.EVENTS.push(
    { id: 'cards', w: 2, make: () => (P().money >= 400 ? { big: Math.min(3000, Math.round(P().money / 2 / 50) * 50) } : null),
      title: 'The card room',
      text: (c) => 'The hotel has a card room and a croupier who never smiles. Two drivers are already at the chemin de fer table.',
      choices: [
        { label: 'A few hands for \u00a3300', tags: ['~Money'], fx: () => { if (U.chance(0.46)) { P().money += 300; gamble(300, 0); return 'You walk away \u00a3300 up. Quit while ahead.'; } spend(300); gamble(0, 300); return 'The cards go cold. \u00a3300 gone.'; } },
        { label: (c) => `Play big: ${U.money(c.big)}`, tags: ['~Money', '-Tired'], fx: (c) => { GP.S.wk.flags.tired = true; if (U.chance(0.44)) { P().money += c.big; gamble(c.big, 0); GP.adj('rep', 0, 1, 'the talk of the casino'); return `A run of luck at 3am. You win ${U.money(c.big)} and the room applauds.`; } spend(c.big); gamble(0, c.big); return `You lose ${U.money(c.big)} and most of the night.`; } },
        { label: 'Watch, then go to bed', tags: ['~Rested, if you can sleep'], fx: () => { if (U.chance(0.5)) { GP.S.wk.flags.rested = true; return 'One of the drivers loses his whole retainer. You sleep well.'; } return 'You lie awake doing the sums on his losses. No rest tonight.'; } },
      ] },
    { id: 'crew_poker', w: 2, make: () => (GP.myTeam() && P().money >= 200 ? {} : null),
      title: 'Poker in the transporter',
      text: () => `${GP.myTeam().chief}'s mechanics have a poker game going on an upturned tyre. They deal you in.`,
      choices: [
        { label: 'Play for \u00a3200', tags: ['+Crew', '~Money', '-Tired'], fx: () => { GP.S.wk.flags.tired = true; if (U.chance(0.5)) { P().money += 200; gamble(200, 0); GP.adj('mech', myT(), 3, 'took their money at cards'); return 'You clean them out. They demand a rematch.'; } spend(200); gamble(0, 200); GP.adj('mech', myT(), 7, 'lost to them at cards'); return 'They take every penny and enjoy it enormously.'; } },
        { label: 'Not tonight, lads', tags: ['-Crew (a little)'], fx: () => { GP.adj('mech', myT(), -2, 'too grand for cards'); return 'Too grand for a game with the lads, are we?'; } },
      ] },
    { id: 'podium_deal', w: 2, make: () => (GP.myTeam() ? { now: 200 + U.ri(1, 4) * 50, bonus: 1500 + U.ri(0, 6) * 250 } : null),
      title: 'A cigarette company',
      text: (c) => `A tobacco firm wants their badge on your overalls this weekend: ${U.money(c.now)} now, and ${U.money(c.bonus)} more if you finish on the podium. Your team has its own sponsors.`,
      choices: [
        { label: 'Wear the badge', tags: ['+Money', '~Podium bonus', '-Boss'], fx: (c) => { P().money += c.now; GP.S.wk.flags.podiumDeal = c.bonus; GP.adj('boss', myT(), -4, 'wore a rival sponsor'); return 'The badge goes on. Your boss pretends not to see it.'; } },
        { label: 'Turn them down', tags: ['+Boss (a little)'], fx: () => { GP.adj('boss', myT(), 2); return 'The man from the tobacco firm tries the next garage.'; } },
      ] },
    { id: 'moneylender', w: 3, make: () => (P().money < 300 && !P().debt ? { amt: 1500, back: 2250 } : null),
      title: 'A man in a camel coat',
      text: (c) => `He has heard you are short. He can lend you ${U.money(c.amt)} tonight. He wants ${U.money(c.back)} back at the end of the season. He does not say what happens if you can't pay.`,
      choices: [
        { label: 'Take the money', tags: ['+Money', '~Debt'], fx: (c) => { P().money += c.amt; P().debt = { amt: c.back, y: GP.S.year }; return 'He counts it out in used notes. "End of the season, then."'; } },
        { label: 'Walk away', tags: ['+Nerve'], fx: () => { P().xp.nerve += 1; return 'He shrugs and lights a cigarette. "Another time."'; } },
      ] },
  );

  /* ================= WINTER: INVESTMENTS AND INSURANCE ================= */
  const garage = GP.SHOP.find((x) => x.id === 'garage');
  if (garage) garage.fx = () => { invest('garage', 3000); GP.adj('rep', 0, 1); return 'You own half a Ford dealership in Surrey. It should pay something every winter.'; };
  GP.SHOP.push(
    { id: 'shares', name: 'Shares in a tyre company', cost: 2000, text: 'A broker in the City says racing tyres are the future. Pays a dividend every winter, if the company survives.', fx: () => { invest('shares', 2000); return 'You own 2,000 shares in Corsair Tyres.'; } },
    { id: 'swiss', avail: (p) => !p.swiss, name: 'Move to Switzerland', cost: 2500, text: 'A chalet above Lake Geneva and a much smaller tax bill every winter. The newspapers at home will not like it.', fx: (p) => { if (p.swiss) return 'You already live there.'; p.swiss = true; GP.adj('rep', 0, -3, 'tax exile'); GP.S.teams.filter((t) => t.nat === p.nat).forEach((t) => GP.adj('boss', t.id, -4, 'left the country')); return 'You move to Switzerland. Reputation -3, and the bosses at home are cool about it.'; } },
    { id: 'insure', avail: (p) => !p.insured, name: 'Life insurance with Lloyd\'s', cost: 600, text: 'The underwriters charge racing drivers a fortune. If the worst happens, the next driver in the Hall of memory starts with \u00a34,000.', fx: (p) => { p.insured = true; return 'Insured. The premium is taken every winter from now on.'; } },
  );
  /* more ways to spend, or earn, a winter */
  GP.SHOP.push(
    { id: 'home', avail: (p) => !!p.swiss, name: 'Move back home', cost: 1500, text: 'The chalet is sold, the tax bill grows again, and the papers forgive you.', fx: (p) => { p.swiss = false; GP.adj('rep', 0, 3, 'came home'); GP.S.teams.filter((t) => t.nat === p.nat).forEach((t) => GP.adj('boss', t.id, 3, 'came home')); return 'Home again. Reputation +3, and the bosses at home warm to you.'; } },
    { id: 'manager', avail: (p) => !p.manager, name: 'Hire a business manager', cost: 1500, text: 'A quiet man with a briefcase who knows the tax rules better than the taxman.', fx: (p) => { p.manager = true; return 'From next winter your tax bill is smaller.'; } },
    { id: 'factory', avail: () => !!myT(), name: 'Spend the winter at the factory', cost: 0, text: 'No pay, long days, and cold tea in the drawing office. The mechanics will remember it.', fx: (p) => { p.stats.feedback += 1; GP.adj('mech', myT(), 10, 'a winter at the factory'); GP.adj('boss', myT(), 4, 'a winter at the factory'); return 'Feedback +1. The crew and the boss think better of you.'; } },
    { id: 'ice', name: 'Ice racing in Sweden', cost: 1200, risk: true, text: 'Studded tyres on a frozen lake. Sideways at a hundred miles an hour.', fx: (p) => { if (U.chance(0.04)) return GP.offseasonCrash('an ice race at \u00c5re'); p.stats.nerve += 2; p.stats.craft += 1; return 'Nerve +2, Racecraft +1.'; } },
    { id: 'nassau', name: 'Nassau Speed Week in the Bahamas', cost: -1500, label: 'Take the drive', risk: true, text: 'A sports car, a beach and a cheque from a rich American. The circuit is an airfield.', fx: (p) => { if (U.chance(0.05)) return GP.offseasonCrash('Nassau Speed Week'); GP.adj('rep', 0, 2, 'Nassau Speed Week'); p.stats.craft += 1; return 'Paid, and Racecraft +1. Reputation +2.'; } },
    { id: 'film', name: 'A part in a motor-racing film', cost: -1200, label: 'Sign up', text: 'You drive for the cameras and say three lines badly. The cheque is real.', fx: () => { GP.adj('rep', 0, 4, 'a film part'); return 'Paid. Reputation +4. The critics are kind about the driving.'; } },
    { id: 'school', name: 'Teach at a racing drivers\' school', cost: -800, label: 'Take the job', text: 'Rich young men, borrowed cars and a lot of shouting from the pit wall.', fx: (p) => { p.stats.craft += 1; return 'Paid. Explaining it makes you better at it: Racecraft +1.'; } },
    { id: 'advert', name: 'Advertise hair cream', cost: -1000, label: 'Sign the contract', text: 'Your face in every barber\'s shop in the country. The other drivers will never let you forget it.', fx: () => { GP.adj('rep', 0, 2, 'a hair cream advert'); GP.racers().filter((d) => !d.isPlayer).slice(0, 3).forEach((d) => GP.adj('drv', d.id, -2, 'laughed at your advert')); return 'Paid. Reputation +2, and a few drivers think it is hilarious.'; } },
    { id: 'harley', name: 'A Harley Street fitness regime', cost: 1200, text: 'Cold baths, a medicine ball and a doctor with very firm opinions.', fx: (p) => { p.stats.cons += 1; p.stats.nerve += 1; return 'Consistency +1, Nerve +1.'; } },
    { id: 'gala', name: 'A charity gala in your honour', cost: 800, text: 'Black tie, a dance band and a raffle for the hospital that patched you up.', fx: () => { GP.adj('rep', 0, 4, 'a charity gala'); GP.racers().filter((d) => d.safety).forEach((d) => GP.adj('drv', d.id, 3, 'the charity gala')); return 'Reputation +4. The safety campaigners approve.'; } },
    { id: 'flying', name: 'Flying lessons', cost: 700, text: 'A Tiger Moth, a patient instructor and a lot of grass airfields.', fx: (p) => { p.stats.nerve += 1; return 'Nerve +1. You solo in March.'; } },
  );
  function invest(k, v) { (P().invest = P().invest || []).push({ k, v, y: GP.S.year }); }
  const INV = { garage: { name: 'the garage business', bust: 0.08, lo: 0.05, hi: 0.3 }, shares: { name: 'the tyre shares', bust: 0.16, lo: 0.08, hi: 0.5 } };

  function winter(report) {
    const S = GP.S, p = P();
    S.socialLeft = 2;
    const lines = [];
    (p.invest || []).slice().forEach((iv) => {
      const d = INV[iv.k]; if (!d) return;
      if (U.chance(d.bust)) { p.invest = p.invest.filter((x) => x !== iv); lines.push(`Bad news: ${d.name} has gone bust. The ${U.money(iv.v)} is gone.`); return; }
      const pay = Math.round(iv.v * U.r(d.lo, d.hi) / 10) * 10;
      p.money += pay; lines.push(`${d.name.charAt(0).toUpperCase() + d.name.slice(1)} pays ${U.money(pay)}.`);
    });
    (p.loans || []).forEach((l) => {
      const d = GP.drv(l.d);
      const ok = d && d.status === 'active' && U.chance(0.35 + Math.max(0, d.rel) / 250);
      if (ok) { p.money += Math.round(l.amt * 1.3); lines.push(`${d.name} pays back the ${U.money(l.amt)} you lent him, with ${U.money(Math.round(l.amt * 0.3))} interest.`); }
      else if (d && d.status === 'active') { GP.adj('drv', d.id, -6, 'owes you money'); lines.push(`${d.name} cannot pay back the ${U.money(l.amt)}. It is awkward between you now.`); }
      else lines.push(`The ${U.money(l.amt)} you lent ${d ? d.name : 'a driver'} will never come back.`);
    });
    p.loans = [];
    if (p.debt) {
      p.money -= p.debt.amt;
      if (p.money < 0) { GP.adj('rep', 0, -6, 'debt collectors'); p.stats.cons = Math.max(20, p.stats.cons - 2); lines.push(`The man in the camel coat collects ${U.money(p.debt.amt)}. You do not have it. His friends visit you in a car park. Consistency -2.`); }
      else lines.push(`You pay the moneylender his ${U.money(p.debt.amt)}.`);
      p.debt = null;
    }
    if (p.insured) {
      const prem = 600;
      if (p.money >= prem) { p.money -= prem; lines.push(`Life insurance premium: ${U.money(prem)}.`); }
      else { p.insured = false; lines.push('You cannot afford the insurance premium. The policy lapses.'); }
    }
    if (p.money > 3000) {
      const tax = Math.round((p.money - 3000) * (p.swiss ? 0.05 : p.manager ? 0.16 : 0.22) / 10) * 10;
      p.money -= tax;
      lines.push(p.swiss ? `Swiss tax and the chalet: ${U.money(tax)}.` : `The Inland Revenue and the cost of living: ${U.money(tax)}.`);
    }
    if (lines.length) report.push({ text: 'Money: ' + lines.join(' ') });
  }

  /* ================= HOOKS INTO THE CORE GAME ================= */
  const prep = GP.prepWeekend;
  GP.prepWeekend = function () {
    prep.apply(this, arguments);
    const S = GP.S;
    S.socialLeft = 1;
    if (S.wk) { S.wk.services = GP.svcPick(); S.wk.bought = []; S.wk.bet = null; }
  };

  const sEnd = GP.seasonEnd;
  GP.seasonEnd = function () {
    sEnd.apply(this, arguments);
    const S = GP.S;
    if (S.off && S.off.report && !S.over) { winter(S.off.report); S.off.shop = GP.shopPick(4); GP.save(); }
  };

  const fin = GP.finishRace;
  GP.finishRace = function () {
    const w = GP.S.wk, already = w.race && w.race.done;
    fin.apply(this, arguments);
    if (already || !w.result) return;
    const res = w.result, me = res.rows.find((x) => x.id === 'P');
    const mate = me && res.rows.find((x) => x.id !== 'P' && x.teamId && x.teamId === me.teamId);
    if (w.bet && !w.bet.done) {
      const b = w.bet; b.done = true;
      const ok = me && !me.out && ({ win: me.pos === 1, podium: me.pos <= 3, points: me.pts > 0, finish: true, mate: !mate || mate.out || mate.pos > me.pos })[b.mkt];
      const mk = GP.BET_MARKETS.find((x) => x.k === b.mkt).name.toLowerCase();
      if (ok) { const pay = Math.round(b.stake * b.odds); P().money += pay; gamble(pay - b.stake, 0); res.notes.push(`The bookmaker pays out: ${U.money(pay)} on your ${U.money(b.stake)} bet (${mk}).`); }
      else { gamble(0, b.stake); res.notes.push(`Your ${U.money(b.stake)} bet (${mk}) is lost.`); }
    }
    if (w.flags.podiumDeal) {
      if (me && !me.out && me.pos <= 3) { P().money += w.flags.podiumDeal; res.notes.push(`The tobacco firm pays the ${U.money(w.flags.podiumDeal)} podium bonus.`); }
      else res.notes.push('No podium, no bonus. The badge comes off.');
      w.flags.podiumDeal = 0;
    }
  };

  const perf = GP.perfOf;
  GP.perfOf = function (d, rain, session) {
    let v = perf.apply(this, arguments);
    const f = GP.S.wk && GP.S.wk.flags;
    if (d.isPlayer && f) { if (f.fuel) v += 0.5; if (f.qtyres && session === 'quali') v += 0.6; }
    return v;
  };

  const dang = GP.dangerEff;
  GP.dangerEff = function () { const f = GP.S.wk && GP.S.wk.flags; return Math.max(0.15, dang() - (f && f.marshals ? 0.07 : 0)); };

  const rec = GP.recordCareer;
  GP.recordCareer = function (fate) {
    const insured = GP.S && GP.S.player.insured && /Killed/.test(fate);
    rec.apply(this, arguments);
    if (insured) { const l = GP.legacy(); l.insurance = (l.insurance || 0) + 4000; GP.store.set(GP.LEGACY_KEY, l); }
  };

  /* saves from before this module: give them this weekend's meeting and errands */
  const mig = GP.migrateDev;
  GP.migrateDev = function () {
    mig.apply(this, arguments);
    const S = GP.S;
    if (S && S.socialLeft == null) {
      S.socialLeft = S.screen === 'offseason' ? 2 : 1;
      if (S.wk && !S.wk.services) { S.wk.services = GP.svcPick(); S.wk.bought = []; }
    }
  };

  const ng = GP.newGame;
  GP.newGame = function () {
    ng.apply(this, arguments);
    const l = GP.legacy();
    if (l.insurance) {
      P().money += l.insurance;
      GP.news(`A cheque from Lloyd's: ${U.money(l.insurance)} from a past driver's life insurance.`);
      l.insurance = 0; GP.store.set(GP.LEGACY_KEY, l);
    }
    GP.S.socialLeft = 2;
  };
})();
