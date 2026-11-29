/* Flat Out - a third book of paddock dilemmas. Every answer gains something and costs
   something; no answer is free and none wins on every count. */
(function () {
  const U = GP.U;
  const nm = (id) => { const d = GP.drv(id); return d ? d.name : 'someone'; };
  const sur = (id) => nm(id).split(' ').pop();
  const myT = () => GP.me().teamId;
  const team = () => GP.myTeam();
  const flag = (k, v = true) => { GP.S.wk.flags[k] = v; };
  const P = () => GP.S.player;
  const tr = () => GP.track(GP.S.wk.trackId);
  const other = (pred) => { const pool = GP.racers().filter((d) => !d.isPlayer && (!pred || pred(d))); return pool.length ? U.pick(pool) : null; };
  const pay = (n) => { P().money -= n; };
  const earn = (n) => { P().money += n; };
  const hasTeam = () => !!team();
  const relia = (n) => flag('relia', (GP.S.wk.flags.relia || 0) + n);
  const fee = (lo, hi) => Math.round((U.ri(lo, hi) + P().rep * 8) / 50) * 50;

  GP.EVENTS.push(
    { id: 'chassis_crack', w: 2, make: () => (hasTeam() ? {} : null),
      title: 'A hairline crack',
      text: () => `${team().chief} finds a hairline crack in a chassis tube. Welding it means missing first practice; leaving it means hoping.`,
      choices: [
        { label: 'Weld it now', tags: ['+Reliability', '-One practice run'], fx: () => { relia(6); GP.S.wk.runsLeft = Math.max(1, GP.S.wk.runsLeft - 1); return 'A neat repair. You lose a run while it cools.'; } },
        { label: 'Leave it and watch it', tags: ['+All your practice runs', '-Reliability'], fx: () => { relia(-8); return 'You drive past every bump with your heart in your mouth.'; } },
      ] },
    { id: 'rival_wife', w: 1, make: () => { const d = other(); return d ? { d: d.id } : null; },
      title: 'A word in your ear',
      text: (c) => `${sur(c.d)}'s wife catches you by the motorhome. She begs you to give him room on the first lap: he has not slept since his crash last month.`,
      choices: [
        { label: 'Promise to be careful', tags: ['+Him', '-Racecraft edge on lap one'], fx: (c) => { GP.adj('drv', c.d, 10, 'gave his word to his wife'); flag('gentle'); return 'You give your word. You will have to keep it.'; } },
        { label: '"It is a motor race."', tags: ['+Nerve', '-Him', '-Reputation (a little)'], fx: (c) => { GP.adj('drv', c.d, -8, 'brushed off his wife'); GP.adj('rep', 0, -1); P().xp.nerve += 1; return 'She walks away in tears. Someone saw.'; } },
      ] },
    { id: 'ex_mechanic', w: 2, make: () => { const t = GP.S.teams.find((x) => x.id !== myT() && x.prestige > 60); return t && hasTeam() ? { t: t.id } : null; },
      title: 'A mechanic for sale',
      text: (c) => `A mechanic sacked by ${GP.team(c.t).name} offers you their gearbox drawings for ${U.money(500)}. He is bitter and drunk.`,
      choices: [
        { label: 'Buy the drawings', tags: ['+Setup feedback', '+Car (a little)', '-Money', '~Their boss may hear'], fx: (c) => { pay(500); flag('notes'); GP.devPush(team(), 'handling', 1.2); if (U.chance(0.3)) { GP.adj('boss', c.t, -15, 'bought his drawings'); return 'Useful drawings. Unfortunately he boasts about it in the bar.'; } return 'Useful drawings, and he keeps his mouth shut.'; } },
        { label: 'Send him away', tags: ['+Reputation (a little)', '-A chance missed'], fx: () => { GP.adj('rep', 0, 1); return 'He spits on your shoes and staggers off. Word gets round that you are straight.'; } },
        { label: 'Tell his old boss', tags: ['+Their boss', '-Mechanics everywhere'], fx: (c) => { GP.adj('boss', c.t, 8, 'warned him'); GP.adj('mech', myT(), -4, 'grassed on a mechanic'); return 'His old boss is grateful. Mechanics in every garage hear about it.'; } },
      ] },
    { id: 'heatwave_water', w: 2, make: () => (hasTeam() ? {} : null),
      title: 'A heatwave',
      text: () => 'It is forty degrees in the shade. The team can fit a bigger radiator, which is heavier, or race as it is.',
      choices: [
        { label: 'Fit the big radiator', tags: ['+Reliability', '-Pace'], fx: () => { relia(7); flag('heavy'); return 'Cooler water, slower car.'; } },
        { label: 'Race as it is', tags: ['~The engine may boil'], fx: () => { relia(-6); return 'You will watch the temperature gauge more than the road.'; } },
      ] },
    { id: 'royal', w: 1, make: () => (P().rep >= 25 ? {} : null),
      title: 'Royalty in the paddock',
      text: () => 'A princess is visiting the circuit and wants to sit in a racing car. The organisers suggest yours. It will take the morning.',
      choices: [
        { label: 'Show her round', tags: ['+Reputation', '-Setup time'], fx: () => { GP.adj('rep', 0, 4, 'a royal visit'); flag('noDebrief'); return 'The photograph is on every front page. Your setup is rushed.'; } },
        { label: 'Send the chief mechanic', tags: ['+Crew', '-Reputation (a little)'], fx: () => { GP.adj('mech', myT(), 4, 'his moment with royalty'); GP.adj('rep', 0, -1); return 'The chief is thrilled. The press wonder where you were.'; } },
      ] },
    { id: 'tyre_war', w: 2, make: () => (hasTeam() ? {} : null),
      title: 'A tyre war',
      text: () => 'Two tyre companies are fighting for the paddock. The newcomer offers you free tyres and a fee to switch for this race.',
      choices: [
        { label: 'Switch for the fee', tags: ['+Money', '~Unknown grip', '-Boss'], fx: () => { const f = fee(300, 700); earn(f); GP.adj('boss', myT(), -4, 'broke the tyre deal'); if (U.chance(0.5)) { flag('qtyres'); return `${U.money(f)}, and the new tyres are good.`; } flag('shaken'); return `${U.money(f)}, and the new tyres are dreadful.`; } },
        { label: 'Stay with the team\'s supplier', tags: ['+Boss (a little)', '-Money you could have had'], fx: () => { GP.adj('boss', myT(), 2); return 'Loyal. Poorer.'; } },
      ] },
    { id: 'young_fan_lap', w: 1, make: () => (hasTeam() ? {} : null),
      title: 'A lap for the boy',
      text: () => 'A boy in a wheelchair has written to you all season. His father asks if you would drive him round the circuit in a road car before practice.',
      choices: [
        { label: 'Of course', tags: ['+Reputation', '+Nerve', '-Tired'], fx: () => { GP.adj('rep', 0, 3, 'a lap for a young fan'); P().xp.nerve += 1; flag('tired'); return 'He laughs all the way round. You will remember it longer than any win.'; } },
        { label: 'After the race, perhaps', tags: ['+Focus', '-Reputation (a little)'], fx: () => { flag('focused'); GP.adj('rep', 0, -1); return 'The father nods. The boy tries not to look disappointed.'; } },
      ] },
    { id: 'safety_belt', w: 2, make: () => (hasTeam() ? {} : null),
      title: 'A seat belt?',
      text: () => 'An aircraft firm offers a safety harness. Most drivers believe it is better to be thrown clear. The crew think you are mad to consider it.',
      choices: [
        { label: 'Fit the harness', tags: ['+Safer crashes', '-Crew (a little)', '-Reputation (a little)'], fx: () => { flag('marshals'); GP.adj('mech', myT(), -2, 'fitted that harness'); GP.adj('rep', 0, -1, 'strapped in like a pilot'); return 'You are strapped in like a bomber pilot. The other drivers laugh.'; } },
        { label: 'Be thrown clear, like a man', tags: ['+Reputation (a little)', '-Danger as usual'], fx: () => { GP.adj('rep', 0, 1); return 'The old way. Pray you are thrown somewhere soft.'; } },
      ] },
    { id: 'journalist_rival', w: 2, make: () => { const d = other((x) => x.rel < 0); return d ? { d: d.id } : null; },
      title: 'Bad blood in print',
      text: (c) => `A journalist shows you a quote from ${nm(c.d)}: "He drives like a taxi driver." He wants your reply for tomorrow's paper.`,
      choices: [
        { label: 'Hit back hard', tags: ['+Reputation', '+Nerve', '-Him'], fx: (c) => { GP.adj('rep', 0, 2, 'a sharp reply'); P().xp.nerve += 1; GP.adj('drv', c.d, -10, 'a reply in print'); return 'A cracking headline. He will be looking for you on track.'; } },
        { label: 'Laugh it off', tags: ['+Him (a little)', '-Reputation (a little)'], fx: (c) => { GP.adj('drv', c.d, 3, 'took it well'); GP.adj('rep', 0, -1); return 'Gracious, but the paper prints it as weakness.'; } },
      ] },
    { id: 'night_noise', w: 2, make: () => ({}),
      title: 'A fair in the square',
      text: () => 'There is a fair under your hotel window: a brass band, fireworks and dancing until dawn. A quieter hotel is out of town.',
      choices: [
        { label: 'Move out of town', tags: ['+Rested', '-Money', '-Tired in the morning drive'], fx: () => { pay(fee(150, 300)); flag('rested'); return 'Quiet, a long drive, and a good night.'; } },
        { label: 'Join the dancing', tags: ['+Friends', '-Hangover'], fx: () => { const d = other(); if (d) GP.adj('drv', d.id, 5, 'danced in the square'); flag('hangover'); return 'A wonderful night. A terrible morning.'; } },
        { label: 'Earplugs and hope', tags: ['~Rested, if they work'], fx: () => { if (U.chance(0.4)) { flag('rested'); return 'They work. Somehow.'; } flag('tired'); return 'The fireworks win.'; } },
      ] },
    { id: 'kit_car', w: 1, make: () => (P().money > 3000 ? {} : null),
      title: 'An investment opportunity',
      text: () => 'A smooth young man wants backing to build a kit sports car with your name on it. He needs \u00a32,000.',
      choices: [
        { label: 'Back him', tags: ['~It might pay well', '-Money'], fx: () => { pay(2000); if (U.chance(0.35)) { const r = U.ri(4000, 7000); earn(r); return `The cars sell. You are paid ${U.money(r)} by Christmas.`; } return 'He vanishes to South America with the money.'; } },
        { label: 'Lend your name only', tags: ['+Money (a little)', '-Reputation (a little)'], fx: () => { earn(300); GP.adj('rep', 0, -1, 'a dubious kit car'); return 'Three hundred pounds and an embarrassing advertisement.'; } },
        { label: 'Show him the door', tags: ['+Keep your money', '-A chance missed'], fx: () => 'He tries the next driver along.' },
      ] },
    { id: 'injured_rival_visit', w: 1, make: () => { const d = GP.activeDrivers().find((x) => !x.isPlayer && x.injured > 0); return d ? { d: d.id } : null; },
      title: 'In hospital',
      text: (c) => `${nm(c.d)} is in hospital after his accident. The visiting hour clashes with the drivers' briefing.`,
      choices: [
        { label: 'Visit him', tags: ['+Him', '-Boss (a little)'], fx: (c) => { GP.adj('drv', c.d, 12, 'visited him in hospital'); GP.adj('boss', myT(), -2, 'missed the briefing'); return 'He grips your hand. Your boss is less moved.'; } },
        { label: 'Send flowers', tags: ['+Him (a little)', '-Money (a little)'], fx: (c) => { pay(50); GP.adj('drv', c.d, 4, 'sent flowers'); return 'A big bunch, with a card.'; } },
      ] },
    { id: 'pole_bonus', w: 2, make: () => (hasTeam() ? {} : null),
      title: 'A bonus for pole',
      text: () => 'A petrol company offers a bonus to whoever takes pole. Your engineer could fit a lighter fuel tank for qualifying, but the car will be twitchy.',
      choices: [
        { label: 'Go for pole', tags: ['+Qualifying pace', '-Crash risk in qualifying'], fx: () => { flag('softTyres'); flag('twitchy'); return 'Light, fast and nervous.'; } },
        { label: 'Qualify on the race setup', tags: ['+Setup feedback', '-Qualifying pace'], fx: () => { flag('notes'); return 'Slower on one lap, better on eighty.'; } },
      ] },
    { id: 'teammate_lend', w: 2, make: () => { const m = GP.mate(); return m && P().money > 800 ? { d: m.id } : null; },
      title: 'Short of money',
      text: (c) => `${nm(c.d)} is behind on his rent and the team has not paid him for a month. He asks to borrow ${U.money(500)}.`,
      choices: [
        { label: 'Lend it', tags: ['+Him', '-Money', '~You may not see it again'], fx: (c) => { pay(500); GP.adj('drv', c.d, 12, 'lent him money'); (P().loans = P().loans || []).push({ d: c.d, amt: 500, y: GP.S.year }); return 'He promises to pay you back at the end of the season.'; } },
        { label: '"Ask the boss."', tags: ['+Keep your money', '-Him'], fx: (c) => { GP.adj('drv', c.d, -6, 'refused a loan'); return 'He nods stiffly and leaves.'; } },
      ] },
    { id: 'new_helmet_design', w: 1, make: () => ({}),
      title: 'A new helmet',
      text: () => 'A designer offers to paint your helmet in national colours, bold and famous, or to leave it plain.',
      choices: [
        { label: 'Bold national colours', tags: ['+Reputation', '+Home bosses', '-Money'], fx: () => { pay(fee(200, 400)); GP.adj('rep', 0, 2, 'a famous helmet'); GP.S.teams.filter((t) => t.nat === P().nat).forEach((t) => GP.adj('boss', t.id, 2, 'national colours')); return 'Everyone knows it is you from the grandstand.'; } },
        { label: 'Leave it plain', tags: ['+Keep your money', '-Nobody notices'], fx: () => 'Plain white. Professional. Forgettable.' },
      ] },
    { id: 'gearbox_whisper', w: 2, make: () => { const d = other((x) => x.teamId !== myT()); return d ? { d: d.id } : null; },
      title: 'A weakness',
      text: (c) => `In the bar you overhear that ${nm(c.d)}'s gearbox is jumping out of third. If you sit on his tail into the slow corners, it might break.`,
      choices: [
        { label: 'Hound him all race', tags: ['~He may break down', '-Him', '-Tyres and nerves'], fx: (c) => { GP.adj('drv', c.d, -6, 'hounded him'); flag('hound', c.d); flag('tired'); return 'You will sit on his gearbox until it gives.'; } },
        { label: 'Tell him about it', tags: ['+Him', '-Your advantage'], fx: (c) => { GP.adj('drv', c.d, 10, 'warned him'); return 'He is astonished, then grateful.'; } },
        { label: 'Forget you heard it', tags: ['~Nothing changes'], fx: () => 'Not your business.' },
      ] },
    { id: 'rain_tyres', w: 2, make: () => (hasTeam() && GP.S.wk.rainR ? {} : null),
      title: 'Rain coming',
      text: () => 'The barometer is falling. The team can cut the tread of your tyres for the wet now, and be slower if it stays dry.',
      choices: [
        { label: 'Cut the tyres for rain', tags: ['+Wet pace', '-If it stays dry'], fx: () => { flag('wetCut'); return 'Deep grooves. Now it had better rain.'; } },
        { label: 'Keep the dry tyres', tags: ['+Dry pace', '-If it rains'], fx: () => { flag('dryKeep'); return 'You gamble on the sky.'; } },
      ] },
    { id: 'factory_visit', w: 1, make: () => (hasTeam() ? {} : null),
      title: 'The factory workers',
      text: () => 'The team\'s factory workers have come by coach to watch. They want you to eat lunch with them in the car park.',
      choices: [
        { label: 'Lunch in the car park', tags: ['+Crew', '+Boss (a little)', '-Rest'], fx: () => { GP.adj('mech', myT(), 5, 'lunch with the workers'); GP.adj('boss', myT(), 2); flag('tired'); return 'Sandwiches, beer and a hundred handshakes.'; } },
        { label: 'A quick wave from the pit wall', tags: ['+Rested', '-Crew (a little)'], fx: () => { flag('rested'); GP.adj('mech', myT(), -2, 'waved from the pit wall'); return 'They cheer politely. Some of them mutter.'; } },
      ] },
    { id: 'tax_man', w: 1, make: () => (P().money > 5000 && !P().swiss ? {} : null),
      title: 'The taxman',
      text: () => 'A letter from the Inland Revenue questions your declared winnings. An accountant says he can make it go away, for a fee.',
      choices: [
        { label: 'Pay the accountant', tags: ['-Money', '+No trouble'], fx: () => { pay(fee(500, 900)); return 'The letter goes quiet.'; } },
        { label: 'Ignore it', tags: ['~It may go away', '-Or cost far more'], fx: () => { if (U.chance(0.5)) return 'You never hear another word.'; const f = Math.round(P().money * 0.08 / 50) * 50; pay(f); return `It does not go away. Back taxes and a fine: ${U.money(f)}.`; } },
      ] },
    { id: 'priest', w: 1, make: () => (tr().danger >= 0.6 ? {} : null),
      title: 'The chapel',
      text: () => 'The drivers are invited to a blessing at the circuit chapel. It is early, it is long, and half of them go.',
      choices: [
        { label: 'Go to the blessing', tags: ['+Nerve', '+Some drivers', '-Tired'], fx: () => { P().xp.nerve += 1; GP.racers().filter((d) => d.safety).forEach((d) => GP.adj('drv', d.id, 2, 'the blessing')); flag('tired'); return 'Quiet, candles, and names read out. It steadies you.'; } },
        { label: 'Stay in bed', tags: ['+Rested', '-Some drivers (a little)'], fx: () => { flag('rested'); GP.racers().filter((d) => d.safety).forEach((d) => GP.adj('drv', d.id, -1, 'missed the blessing')); return 'You sleep through the bells.'; } },
      ] },
  );

  /* new conditions some of these leave behind */
  const perf = GP.perfOf;
  GP.perfOf = function (d, rain, session) {
    let v = perf.apply(this, arguments);
    const w = GP.S.wk, f = w && w.flags;
    if (d.isPlayer && f) {
      if (f.heavy) v -= 0.6;
      if (f.gentle && session === 'race' && w.race && w.race.stage === 0) v -= 1.5;
      if (f.wetCut) v += rain ? 1.5 : -1.2;
      if (f.dryKeep) v += rain ? -1.5 : 0.4;
    } else if (f && f.hound && f.hound === d.id && session === 'race') v -= 0.4;
    return v;
  };

  /* no dilemma again for the next dozen weekends */
  const pick = GP.pickEvent;
  GP.pickEvent = function () {
    const S = GP.S, recent = S.evRecent || [];
    const keep = GP.EVENTS;
    GP.EVENTS = keep.filter((e) => !recent.includes(e.id));
    let ev;
    try { ev = pick.apply(this, arguments); } finally { GP.EVENTS = keep; }
    if (!ev) ev = pick.apply(this, arguments);
    if (ev) { S.evRecent = [ev.id].concat(recent).slice(0, 12); }
    return ev;
  };
})();
