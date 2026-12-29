const { getRedisCreds, getJson, setJson } = require('./_store');

const KEY_PLAYERS = 'radicalred:mmo:players:v1';
const KEY_BATTLES = 'radicalred:mmo:battles:v1';
const TTL_MS = 30000;

function calcDamage(attacker, defender, moveObj) {
  const power = Number(moveObj?.power) || 0;
  if (power <= 0) return { dmg: 0, note: 'Status move' };
  const lv = Number(attacker.level) || 10;
  const atk = 45 + lv * 1.6;
  const def = 40 + (Number(defender.level) || 10) * 1.4;
  const stab = (attacker.types || []).includes(moveObj.type) ? 1.5 : 1.0;
  const rand = 0.85 + Math.random() * 0.15;
  const dmg = Math.max(1, Math.floor(((((2 * lv) / 5 + 2) * power * (atk / def)) / 50 + 2) * stab * rand));
  return { dmg, note: stab > 1 ? 'STAB!' : '' };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const creds = getRedisCreds();
  if (!creds) {
    return res.status(200).json({ cloudEnabled: false, players: [], battles: [] });
  }

  const now = Date.now();
  let players = await getJson(creds, KEY_PLAYERS, {});
  let battles = await getJson(creds, KEY_BATTLES, {});

  // Prune stale players (> 30s inactive)
  let pruned = false;
  for (const [pid, p] of Object.entries(players)) {
    if (now - (p.lastSeen || 0) > TTL_MS) {
      delete players[pid];
      pruned = true;
    }
  }
  // Prune old finished battles (> 2 min)
  for (const [bid, b] of Object.entries(battles)) {
    if (now - (b.updatedAt || 0) > 120000) {
      delete battles[bid];
      pruned = true;
    }
  }

  if (req.method === 'GET') {
    if (pruned) {
      await setJson(creds, KEY_PLAYERS, players);
      await setJson(creds, KEY_BATTLES, battles);
    }
    const myId = req.query?.id || '';
    const myBattles = Object.values(battles).filter(
      b => b.p1?.id === myId || b.p2?.id === myId
    );
    return res.status(200).json({
      cloudEnabled: true,
      players: Object.values(players),
      battles: myBattles
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const action = body.action || 'sync';
  const pid = String(body.id || '').slice(0, 40);

  if (action === 'sync' && pid) {
    const prev = players[pid] || {};
    players[pid] = {
      id: pid,
      name: String(body.name || prev.name || 'Red').slice(0, 20),
      avatar: body.avatar === 'green' ? 'green' : 'red',
      x: typeof body.x === 'number' ? body.x : (prev.x ?? 15),
      y: typeof body.y === 'number' ? body.y : (prev.y ?? 67),
      dir: body.dir || prev.dir || 'down',
      zoneName: String(body.zoneName || prev.zoneName || 'Pallet Town').slice(0, 40),
      party: Array.isArray(body.party) ? body.party.slice(0, 6) : (prev.party || []),
      lastSeen: now
    };
    await setJson(creds, KEY_PLAYERS, players);
    const myBattles = Object.values(battles).filter(
      b => b.p1?.id === pid || b.p2?.id === pid
    );
    return res.status(200).json({
      cloudEnabled: true,
      players: Object.values(players),
      battles: myBattles
    });
  }

  if (action === 'leave' && pid) {
    delete players[pid];
    await setJson(creds, KEY_PLAYERS, players);
    return res.status(200).json({ ok: true });
  }

  if (action === 'challenge' && pid && body.targetId) {
    const p1 = players[pid];
    const p2 = players[body.targetId];
    if (!p1 || !p2) return res.status(404).json({ error: 'Player not online' });
    if (!p1.party?.length || !p2.party?.length) {
      return res.status(400).json({ error: 'Both players need at least 1 Pokémon' });
    }
    const bid = `b_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const prepParty = (party) => party.map(m => ({
      ...m,
      hp: m.maxHp || (30 + (m.level || 5) * 3),
      maxHp: m.maxHp || (30 + (m.level || 5) * 3)
    }));
    battles[bid] = {
      id: bid,
      status: 'pending', // pending | active | finished
      turn: pid,
      winner: null,
      log: [`${p1.name} challenged ${p2.name} to a Pokémon battle!`],
      updatedAt: now,
      p1: { id: p1.id, name: p1.name, avatar: p1.avatar, activeIdx: 0, party: prepParty(p1.party) },
      p2: { id: p2.id, name: p2.name, avatar: p2.avatar, activeIdx: 0, party: prepParty(p2.party) }
    };
    await setJson(creds, KEY_BATTLES, battles);
    return res.status(200).json({ ok: true, battle: battles[bid] });
  }

  if (action === 'respond_battle' && body.battleId) {
    const b = battles[body.battleId];
    if (!b) return res.status(404).json({ error: 'Battle not found' });
    if (body.accept) {
      b.status = 'active';
      b.log.push(`${b.p2.name} accepted! Battle start!`);
    } else {
      b.status = 'finished';
      b.winner = b.p1.id;
      b.log.push(`${b.p2.name} declined the battle.`);
    }
    b.updatedAt = now;
    await setJson(creds, KEY_BATTLES, battles);
    return res.status(200).json({ ok: true, battle: b });
  }

  if (action === 'battle_move' && body.battleId && pid) {
    const b = battles[body.battleId];
    if (!b || b.status !== 'active') return res.status(400).json({ error: 'Battle not active' });
    if (b.turn !== pid) return res.status(400).json({ error: 'Not your turn' });

    const me = b.p1.id === pid ? b.p1 : b.p2;
    const opp = b.p1.id === pid ? b.p2 : b.p1;
    const myMon = me.party[me.activeIdx];
    const oppMon = opp.party[opp.activeIdx];
    if (!myMon || !oppMon) return res.status(400).json({ error: 'Invalid active mon' });

    const mv = body.move || { name: 'Tackle', type: 'Normal', power: 40 };
    const { dmg, note } = calcDamage(myMon, oppMon, mv);
    oppMon.hp = Math.max(0, oppMon.hp - dmg);
    b.log.push(`${me.name}'s ${myMon.name} used ${mv.name}! ${dmg > 0 ? `(-${dmg} HP ${note})` : ''}`);

    if (oppMon.hp <= 0) {
      b.log.push(`${opp.name}'s ${oppMon.name} fainted!`);
      const nextIdx = opp.party.findIndex(m => m.hp > 0);
      if (nextIdx === -1) {
        b.status = 'finished';
        b.winner = me.id;
        b.log.push(`🏆 ${me.name} won the battle!`);
      } else {
        opp.activeIdx = nextIdx;
        b.log.push(`${opp.name} sent out ${opp.party[nextIdx].name}!`);
      }
    }

    if (b.status === 'active') {
      b.turn = opp.id;
    }
    b.updatedAt = now;
    await setJson(creds, KEY_BATTLES, battles);
    return res.status(200).json({ ok: true, battle: b });
  }

  return res.status(400).json({ error: 'Unknown action' });
};
