(() => {
  'use strict';

  const MMO_SAVE_KEY = 'radical_red_mmo_player_v1';
  const POKEMON_LIST = window.POKEMON_1025 || [];
  const MOVES_LIST = window.FIRERED_MOVES || [];
  const MOVES_MAP = new Map(MOVES_LIST.map(m => [m.name.toLowerCase(), m]));
  const MON_BY_NUM = new Map();
  const MON_BY_ID = new Map();
  POKEMON_LIST.forEach(p => {
    if (!p.regionForm && !MON_BY_NUM.has(p.num)) MON_BY_NUM.set(p.num, p);
    MON_BY_ID.set(p.id, p);
  });

  function getMon(k) {
    if (typeof k === 'string' && MON_BY_ID.has(k)) return MON_BY_ID.get(k);
    return MON_BY_NUM.get(Number(k)) || MON_BY_ID.get(k) || POKEMON_LIST[0];
  }

  function avatarUrl(av) {
    return av === 'green'
      ? 'https://play.pokemonshowdown.com/sprites/trainers/leaf-gen3.png'
      : 'https://play.pokemonshowdown.com/sprites/trainers/red-gen3.png';
  }

  function spriteUrl(spriteId, isShiny) {
    return isShiny
      ? `https://play.pokemonshowdown.com/sprites/gen5-shiny/${spriteId}.png`
      : `https://play.pokemonshowdown.com/sprites/gen5/${spriteId}.png`;
  }

  const ZONE_COORDS = [
    { id: 'route-1', name: 'Route 1', x: 15, y: 60 },
    { id: 'route-22', name: 'Route 22', x: 8, y: 49 },
    { id: 'route-2', name: 'Route 2', x: 14, y: 38 },
    { id: 'viridian-forest', name: 'Viridian Forest', x: 14, y: 31 },
    { id: 'route-3', name: 'Route 3', x: 24, y: 18 },
    { id: 'mt-moon', name: 'Mt. Moon', x: 31, y: 16 },
    { id: 'route-4', name: 'Route 4', x: 42, y: 15 },
    { id: 'route-24', name: 'Route 24 & 25', x: 58, y: 6 },
    { id: 'route-5', name: 'Route 5', x: 57, y: 24 },
    { id: 'route-6', name: 'Route 6', x: 57, y: 45 },
    { id: 'route-11', name: 'Route 11', x: 67, y: 54 },
    { id: 'route-9', name: 'Route 9 & 10', x: 70, y: 15 },
    { id: 'rock-tunnel', name: 'Rock Tunnel', x: 77, y: 20 },
    { id: 'route-8', name: 'Route 8', x: 70, y: 35 },
    { id: 'pokemon-tower', name: 'Pokémon Tower', x: 78, y: 34 },
    { id: 'route-7', name: 'Route 7', x: 48, y: 35 },
    { id: 'route-16-18', name: 'Route 16-18', x: 30, y: 45 },
    { id: 'route-12-15', name: 'Route 12-15', x: 76, y: 60 },
    { id: 'safari-zone', name: 'Safari Zone', x: 42, y: 76 },
    { id: 'route-21', name: 'Route 21', x: 15, y: 78 },
    { id: 'seafoam-islands', name: 'Seafoam Islands', x: 28, y: 94 },
    { id: 'pokemon-mansion', name: 'Pokémon Mansion', x: 14, y: 95 },
    { id: 'power-plant', name: 'Power Plant', x: 77, y: 24 },
    { id: 'victory-road', name: 'Victory Road', x: 3, y: 20 },
    { id: 'cerulean-cave', name: 'Cerulean Cave', x: 54, y: 12 }
  ];

  function getNearestZone(x, y) {
    let best = ZONE_COORDS[0];
    let bestDist = Infinity;
    for (const z of ZONE_COORDS) {
      const d = (z.x - x) ** 2 + (z.y - y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = z;
      }
    }
    return best;
  }

  let mmo = loadLocalPlayer();
  let joined = false;
  let selectedStarterIdx = 0;
  let onlinePlayers = [];
  let activeBattles = [];
  let wildBattle = null; // { mon, hp, maxHp }
  let activePvpId = null;
  let syncTimer = null;

  function loadLocalPlayer() {
    try {
      const raw = localStorage.getItem(MMO_SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.id) return p;
      }
    } catch (_) {}
    return {
      id: 'plr_' + Date.now() + '_' + Math.floor(Math.random() * 9999),
      name: 'Red',
      avatar: 'red',
      x: 15,
      y: 67,
      dir: 'down',
      party: []
    };
  }

  function saveLocalPlayer() {
    try {
      localStorage.setItem(MMO_SAVE_KEY, JSON.stringify(mmo));
    } catch (_) {}
  }

  function buildPartyMon(monKey, level, abilityOverride, shiny) {
    const p = getMon(monKey);
    const cfg = window.getRadicalRedState ? window.getRadicalRedState() : {};
    const ls = (cfg.learnsets || window.DEFAULT_LEARNSETS || {})[String(monKey)] || [];
    const eligible = ls.filter(m => m.level <= level).map(m => m.move);
    const moves = [];
    for (let i = eligible.length - 1; i >= 0 && moves.length < 4; i--) {
      if (!moves.includes(eligible[i])) moves.unshift(eligible[i]);
    }
    if (!moves.length) moves.push('Tackle', 'Quick Attack');
    const maxHp = 30 + level * 3;
    return {
      num: p.regionForm ? p.id : p.num,
      name: p.name,
      spriteId: p.spriteId,
      types: p.types || ['Normal'],
      level,
      hp: maxHp,
      maxHp,
      ability: abilityOverride || (p.abilities && p.abilities[0]) || 'Overgrow',
      shiny: Boolean(shiny),
      moves
    };
  }

  function renderSetupScreen() {
    const cfg = window.getRadicalRedState ? window.getRadicalRedState() : {};
    const starters = cfg.starters || [
      { num: 1, level: 5 }, { num: 4, level: 5 }, { num: 7, level: 5 }
    ];
    const grid = document.getElementById('mmoStarterChoices');
    if (!grid) return;
    grid.innerHTML = '';
    starters.forEach((s, idx) => {
      const p = getMon(s.num);
      const card = document.createElement('button');
      card.className = `picker-item ${selectedStarterIdx === idx ? 'active' : ''}`;
      card.style.borderColor = selectedStarterIdx === idx ? 'var(--accent)' : 'var(--border)';
      card.innerHTML = `
        <img class="pkmn-sprite-sm" src="${spriteUrl(p.spriteId, false)}" alt="${p.name}" />
        <span class="picker-item-name">${p.name}</span>
        <span class="muted" style="font-size:0.72rem;">Lv.${s.level || 5} • ${s.ability || (p.abilities?.[0] || '')}</span>
      `;
      card.addEventListener('click', () => {
        selectedStarterIdx = idx;
        renderSetupScreen();
      });
      grid.appendChild(card);
    });

    const nameIn = document.getElementById('mmoPlayerName');
    if (nameIn && !nameIn.value) nameIn.value = mmo.name || 'Red';
    updateAvatarBtns();
  }

  function updateAvatarBtns() {
    const bRed = document.getElementById('btnAvatarRed');
    const bGreen = document.getElementById('btnAvatarGreen');
    if (bRed) bRed.className = `btn ${mmo.avatar === 'red' ? 'btn-primary' : 'btn-secondary'}`;
    if (bGreen) bGreen.className = `btn ${mmo.avatar === 'green' ? 'btn-primary' : 'btn-secondary'}`;
  }

  function renderMmoMap() {
    const surf = document.getElementById('mmoMapSurface');
    const vp = document.getElementById('mmoMapViewport');
    if (!surf || !vp) return;

    if (!surf.dataset.tilesLoaded) {
      surf.innerHTML = '';
      for (let x = 0; x < 4; x++) {
        for (let y = 0; y < 4; y++) {
          const tile = document.createElement('img');
          tile.className = 'wmap-tile';
          tile.src = `assets/map/${x}_${y}.png`;
          tile.style.left = `${x * 256}px`;
          tile.style.top = `${y * 256}px`;
          tile.alt = '';
          surf.appendChild(tile);
        }
      }
      surf.dataset.tilesLoaded = '1';
    }

    // Remove old avatar nodes
    surf.querySelectorAll('.mmo-avatar').forEach(n => n.remove());

    const listToShow = onlinePlayers.some(p => p.id === mmo.id)
      ? onlinePlayers
      : [...onlinePlayers, { ...mmo, zoneName: getNearestZone(mmo.x, mmo.y).name }];

    listToShow.forEach(pl => {
      const node = document.createElement('div');
      const isMe = pl.id === mmo.id;
      node.className = `mmo-avatar ${isMe ? 'is-me' : ''}`;
      node.style.left = `${pl.x}%`;
      node.style.top = `${pl.y}%`;
      node.innerHTML = `
        <img src="${avatarUrl(pl.avatar)}" alt="${pl.name}" />
        <span class="mmo-avatar-tag">${pl.name}</span>
      `;
      if (!isMe) {
        node.title = `Click to challenge ${pl.name}`;
        node.addEventListener('click', () => challengePlayer(pl.id));
      }
      surf.appendChild(node);
    });

    // Center camera on my character
    const vpW = vp.clientWidth || 600;
    const vpH = vp.clientHeight || 520;
    const px = (mmo.x / 100) * 1024;
    const py = (mmo.y / 100) * 800;
    const tx = Math.min(0, Math.max(vpW - 1024, vpW / 2 - px));
    const ty = Math.min(0, Math.max(vpH - 800, vpH / 2 - py));
    surf.style.transform = `translate(${tx}px, ${ty}px) scale(1)`;

    const z = getNearestZone(mmo.x, mmo.y);
    document.getElementById('mmoCurrentZoneLabel').textContent = `📍 ${z.name}`;
    document.getElementById('mmoCoordsLabel').textContent = `(${mmo.x.toFixed(0)}%, ${mmo.y.toFixed(0)}%)`;
  }

  function renderMyPartyAndNearby() {
    document.getElementById('mmoPartyCount').textContent = mmo.party.length;
    const pList = document.getElementById('mmoMyPartyList');
    if (pList) {
      pList.innerHTML = mmo.party.map((mon, idx) => `
        <div class="collab-box" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <img class="pkmn-sprite-sm" src="${spriteUrl(mon.spriteId, mon.shiny)}" style="width:40px;height:40px;" />
            <div>
              <div style="font-weight:700;font-size:0.85rem;">${mon.name} ${mon.shiny ? '✨' : ''} <span class="muted">Lv.${mon.level}</span></div>
              <div class="muted" style="font-size:0.72rem;">HP ${mon.hp}/${mon.maxHp} • ${mon.ability}</div>
            </div>
          </div>
          ${idx > 0 ? `<button class="btn btn-sm btn-secondary btn-make-lead" data-idx="${idx}">Lead</button>` : '<span class="badge">Lead</span>'}
        </div>
      `).join('');
      pList.querySelectorAll('.btn-make-lead').forEach(b => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.idx);
          const [picked] = mmo.party.splice(i, 1);
          mmo.party.unshift(picked);
          saveLocalPlayer();
          renderMyPartyAndNearby();
          syncMmo();
        });
      });
    }

    const others = onlinePlayers.filter(p => p.id !== mmo.id);
    document.getElementById('mmoNearbyCount').textContent = others.length;
    const nList = document.getElementById('mmoNearbyList');
    if (nList) {
      nList.innerHTML = others.length ? others.map(pl => `
        <div class="collab-box" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="${avatarUrl(pl.avatar)}" style="width:30px;height:30px;object-fit:contain;" />
            <div>
              <div style="font-weight:700;font-size:0.85rem;">${pl.name}</div>
              <div class="muted" style="font-size:0.72rem;">${pl.zoneName || 'Kanto'} • ${(pl.party || []).length} Pokémon</div>
            </div>
          </div>
          <button class="btn btn-sm btn-primary btn-chal-pl" data-id="${pl.id}">⚔️ Battle</button>
        </div>
      `).join('') : '<div class="muted" style="font-size:0.8rem;">No other players online yet. Share the link!</div>';
      nList.querySelectorAll('.btn-chal-pl').forEach(b => {
        b.addEventListener('click', () => challengePlayer(b.dataset.id));
      });
    }
  }

  function renderPlayersPortal() {
    const badge = document.getElementById('tabBadgePlayers');
    if (badge) badge.textContent = onlinePlayers.length;

    const grid = document.getElementById('playersPortalGrid');
    if (!grid) return;
    if (!onlinePlayers.length) {
      grid.innerHTML = `<div class="empty-sim">No players are currently in the online world. Go to <strong>🎮 Play Online</strong> to enter Kanto!</div>`;
      return;
    }

    grid.innerHTML = onlinePlayers.map(pl => {
      const partySlots = [0, 1, 2, 3, 4, 5].map(i => {
        const mon = (pl.party || [])[i];
        if (!mon) {
          return `<div class="portal-mon-slot muted" style="display:flex;align-items:center;justify-content:center;min-height:68px;">Empty</div>`;
        }
        return `
          <div class="portal-mon-slot">
            <img src="${spriteUrl(mon.spriteId, mon.shiny)}" style="width:42px;height:42px;object-fit:contain;" />
            <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${mon.name} ${mon.shiny ? '✨' : ''}</div>
            <div class="muted">Lv.${mon.level}</div>
          </div>
        `;
      }).join('');

      return `
        <div class="starter-card" style="align-items:stretch;text-align:left;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${avatarUrl(pl.avatar)}" style="width:46px;height:46px;object-fit:contain;background:var(--surface-2);border-radius:50%;padding:4px;border:1px solid var(--border);" />
              <div>
                <div style="font-weight:700;font-size:1.05rem;">${pl.name} ${pl.id === mmo.id ? '<span class="badge">You</span>' : ''}</div>
                <div class="muted" style="font-size:0.78rem;">${pl.avatar === 'green' ? 'Green (Girl)' : 'Red (Boy)'} • 📍 ${pl.zoneName || 'Kanto'}</div>
              </div>
            </div>
            ${pl.id !== mmo.id && joined ? `<button class="btn btn-sm btn-primary btn-portal-battle" data-id="${pl.id}">⚔️ Battle</button>` : ''}
          </div>
          <div class="portal-party-grid">${partySlots}</div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.btn-portal-battle').forEach(b => {
      b.addEventListener('click', () => challengePlayer(b.dataset.id));
    });
  }

  async function syncMmo() {
    try {
      const z = getNearestZone(mmo.x, mmo.y);
      const url = '/api/mmo';
      const res = joined
        ? await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'sync',
              id: mmo.id,
              name: mmo.name,
              avatar: mmo.avatar,
              x: mmo.x,
              y: mmo.y,
              dir: mmo.dir,
              zoneName: z.name,
              party: mmo.party
            })
          })
        : await fetch(`${url}?id=${encodeURIComponent(mmo.id)}`, { cache: 'no-store' });

      if (!res.ok) return;
      const data = await res.json();
      onlinePlayers = data.players || [];
      activeBattles = data.battles || [];
      renderPlayersPortal();
      if (joined) {
        renderMmoMap();
        renderMyPartyAndNearby();
        checkIncomingOrActiveBattles();
      }
    } catch (_) {}
  }

  function movePlayer(dir) {
    if (!joined) return;
    const step = 2.2;
    mmo.dir = dir;
    if (dir === 'up') mmo.y = Math.max(3, mmo.y - step);
    if (dir === 'down') mmo.y = Math.min(97, mmo.y + step);
    if (dir === 'left') mmo.x = Math.max(2, mmo.x - step);
    if (dir === 'right') mmo.x = Math.min(82, mmo.x + step);
    saveLocalPlayer();
    renderMmoMap();
  }

  // ==================== WILD ENCOUNTER & CATCHING ====================
  function triggerWildEncounter() {
    if (!mmo.party.length) return;
    const cfg = window.getRadicalRedState ? window.getRadicalRedState() : {};
    const nearest = getNearestZone(mmo.x, mmo.y);
    const zone = (cfg.zones || []).find(z => z.id === nearest.id) || (cfg.zones || [])[0];
    if (!zone || !zone.encounters?.length) {
      return alert('No Pokémon configured in this grass yet!');
    }
    const totalW = zone.encounters.reduce((a, e) => a + (Number(e.weight) || 1), 0);
    let r = Math.random() * totalW;
    let chosen = zone.encounters[0];
    for (const e of zone.encounters) {
      r -= (Number(e.weight) || 1);
      if (r <= 0) { chosen = e; break; }
    }
    const lv = (chosen.minLv || 3) + Math.floor(Math.random() * ((chosen.maxLv || 5) - (chosen.minLv || 3) + 1));
    const denom = Math.max(1, Number(cfg.shinyDenominator) || 4096);
    const rolls = cfg.shinyCharm ? 3 : 1;
    const prob = 1 - Math.pow(1 - 1 / denom, rolls);
    const isShiny = Math.random() < prob;
    const mon = buildPartyMon(chosen.num, lv, null, isShiny);
    wildBattle = { mon, zoneName: zone.name, log: [`A wild ${mon.name} ${isShiny ? '✨ (SHINY!) ' : ''}appeared in ${zone.name}!`] };
    renderWildBattleModal();
  }

  function renderWildBattleModal() {
    if (!wildBattle) return;
    const modal = document.getElementById('mmoBattleModal');
    const myMon = mmo.party[0];
    const enemy = wildBattle.mon;
    document.getElementById('mmoBattleTitle').textContent = `🌿 Wild Encounter — ${wildBattle.zoneName}`;
    document.getElementById('mmoBattleSubtitle').textContent = 'Battle or throw a Poké Ball to catch!';

    const body = document.getElementById('mmoBattleBody');
    body.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div class="collab-box" style="text-align:center;">
          <div class="muted" style="font-size:0.74rem;">Your Lead</div>
          <img class="pkmn-sprite" src="${spriteUrl(myMon.spriteId, myMon.shiny)}" />
          <div style="font-weight:700;">${myMon.name} Lv.${myMon.level}</div>
          <div class="muted" style="font-size:0.78rem;">HP: ${myMon.hp} / ${myMon.maxHp}</div>
        </div>
        <div class="collab-box" style="text-align:center;border-color:${enemy.shiny ? 'var(--gold)' : 'var(--border)'};">
          <div class="muted" style="font-size:0.74rem;">Wild Pokémon</div>
          <img class="pkmn-sprite" src="${spriteUrl(enemy.spriteId, enemy.shiny)}" />
          <div style="font-weight:700;">${enemy.name} ${enemy.shiny ? '✨' : ''} Lv.${enemy.level}</div>
          <div class="muted" style="font-size:0.78rem;">HP: ${enemy.hp} / ${enemy.maxHp}</div>
        </div>
      </div>
      <div class="collab-box" style="max-height:90px;overflow-y:auto;font-size:0.8rem;">
        ${wildBattle.log.slice(-4).map(l => `<div>• ${l}</div>`).join('')}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        ${myMon.moves.map(mv => `<button class="btn btn-secondary btn-wild-move" data-mv="${mv}">💥 ${mv}</button>`).join('')}
      </div>
      <div style="display:flex;gap:8px;">
        <button id="btnWildCatch" class="btn btn-primary" style="flex:1;justify-content:center;">🔴 Throw Ultra Ball</button>
        <button id="btnWildRun" class="btn btn-danger-ghost">Run</button>
      </div>
    `;
    modal.classList.remove('hidden');

    body.querySelectorAll('.btn-wild-move').forEach(b => {
      b.addEventListener('click', () => {
        const mvObj = MOVES_MAP.get(b.dataset.mv.toLowerCase()) || { name: b.dataset.mv, power: 45, type: 'Normal' };
        const dmg = Math.max(4, Math.floor((mvObj.power || 40) * 0.25 + myMon.level));
        enemy.hp = Math.max(0, enemy.hp - dmg);
        wildBattle.log.push(`${myMon.name} used ${mvObj.name}! (-${dmg} HP)`);
        if (enemy.hp <= 0) {
          wildBattle.log.push(`Wild ${enemy.name} fainted!`);
          setTimeout(() => { wildBattle = null; modal.classList.add('hidden'); }, 900);
        } else {
          const eDmg = Math.max(2, Math.floor(enemy.level * 0.8));
          myMon.hp = Math.max(1, myMon.hp - eDmg);
          wildBattle.log.push(`Wild ${enemy.name} attacked! (-${eDmg} HP)`);
        }
        renderWildBattleModal();
      });
    });

    document.getElementById('btnWildCatch').addEventListener('click', () => {
      if (mmo.party.length >= 6) {
        mmo.party[mmo.party.length - 1] = enemy;
        wildBattle.log.push(`🎉 Caught ${enemy.name}! Replaced slot 6.`);
      } else {
        mmo.party.push(enemy);
        wildBattle.log.push(`🎉 Caught ${enemy.name}! Added to your party.`);
      }
      saveLocalPlayer();
      renderMyPartyAndNearby();
      syncMmo();
      setTimeout(() => { wildBattle = null; modal.classList.add('hidden'); }, 800);
      renderWildBattleModal();
    });

    document.getElementById('btnWildRun').addEventListener('click', () => {
      wildBattle = null;
      modal.classList.add('hidden');
    });
  }

  // ==================== LIVE PVP BATTLES ====================
  async function challengePlayer(targetId) {
    try {
      const res = await fetch('/api/mmo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'challenge', id: mmo.id, targetId })
      });
      const data = await res.json();
      if (data.battle) {
        activePvpId = data.battle.id;
        renderPvpModal(data.battle);
      } else if (data.error) {
        alert(data.error);
      }
    } catch (_) {}
  }

  function checkIncomingOrActiveBattles() {
    const b = activeBattles.find(x => x.status === 'pending' || x.status === 'active') ||
              activeBattles.find(x => x.id === activePvpId);
    if (b) {
      activePvpId = b.id;
      renderPvpModal(b);
    }
  }

  function renderPvpModal(b) {
    const modal = document.getElementById('mmoBattleModal');
    const me = b.p1.id === mmo.id ? b.p1 : b.p2;
    const opp = b.p1.id === mmo.id ? b.p2 : b.p1;
    const myMon = me.party[me.activeIdx] || me.party[0];
    const oppMon = opp.party[opp.activeIdx] || opp.party[0];

    document.getElementById('mmoBattleTitle').textContent = `⚔️ Live PvP: ${me.name} vs ${opp.name}`;
    document.getElementById('mmoBattleSubtitle').textContent =
      b.status === 'pending' ? 'Waiting for challenge response...'
      : (b.status === 'finished' ? 'Battle finished!' : (b.turn === mmo.id ? '🟢 Your Turn!' : `⏳ ${opp.name}'s Turn...`));

    const body = document.getElementById('mmoBattleBody');
    if (b.status === 'pending' && b.p2.id === mmo.id) {
      body.innerHTML = `
        <div class="collab-box" style="text-align:center;">
          <p><strong>${b.p1.name}</strong> challenged you to a Pokémon battle!</p>
          <div style="display:flex;gap:10px;justify-content:center;">
            <button id="btnAcceptPvp" class="btn btn-primary">⚔️ Accept Battle</button>
            <button id="btnDeclinePvp" class="btn btn-danger-ghost">Decline</button>
          </div>
        </div>
      `;
      modal.classList.remove('hidden');
      document.getElementById('btnAcceptPvp').addEventListener('click', () => respondPvp(b.id, true));
      document.getElementById('btnDeclinePvp').addEventListener('click', () => respondPvp(b.id, false));
      return;
    }

    body.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div class="collab-box" style="text-align:center;">
          <div class="muted" style="font-size:0.74rem;">${me.name}</div>
          <img class="pkmn-sprite" src="${spriteUrl(myMon.spriteId, myMon.shiny)}" />
          <div style="font-weight:700;">${myMon.name} Lv.${myMon.level}</div>
          <div class="muted" style="font-size:0.78rem;">HP: ${myMon.hp} / ${myMon.maxHp}</div>
        </div>
        <div class="collab-box" style="text-align:center;">
          <div class="muted" style="font-size:0.74rem;">${opp.name}</div>
          <img class="pkmn-sprite" src="${spriteUrl(oppMon.spriteId, oppMon.shiny)}" />
          <div style="font-weight:700;">${oppMon.name} Lv.${oppMon.level}</div>
          <div class="muted" style="font-size:0.78rem;">HP: ${oppMon.hp} / ${oppMon.maxHp}</div>
        </div>
      </div>
      <div class="collab-box" style="max-height:110px;overflow-y:auto;font-size:0.8rem;">
        ${(b.log || []).slice(-5).map(l => `<div>• ${l}</div>`).join('')}
      </div>
      ${b.status === 'active' && b.turn === mmo.id ? `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          ${(myMon.moves || ['Tackle']).map(mv => `<button class="btn btn-primary btn-pvp-mv" data-mv="${mv}">💥 ${mv}</button>`).join('')}
        </div>
      ` : ''}
    `;
    modal.classList.remove('hidden');

    body.querySelectorAll('.btn-pvp-mv').forEach(btn => {
      btn.addEventListener('click', async () => {
        const mvObj = MOVES_MAP.get(btn.dataset.mv.toLowerCase()) || { name: btn.dataset.mv, type: 'Normal', power: 40 };
        const res = await fetch('/api/mmo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'battle_move', battleId: b.id, id: mmo.id, move: mvObj })
        });
        const data = await res.json();
        if (data.battle) renderPvpModal(data.battle);
      });
    });
  }

  async function respondPvp(battleId, accept) {
    const res = await fetch('/api/mmo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'respond_battle', battleId, id: mmo.id, accept })
    });
    const data = await res.json();
    if (data.battle) renderPvpModal(data.battle);
  }

  // ==================== INIT ====================
  function initMmo() {
    document.getElementById('btnAvatarRed')?.addEventListener('click', () => {
      mmo.avatar = 'red';
      updateAvatarBtns();
    });
    document.getElementById('btnAvatarGreen')?.addEventListener('click', () => {
      mmo.avatar = 'green';
      updateAvatarBtns();
    });

    document.getElementById('btnMmoJoin')?.addEventListener('click', () => {
      mmo.name = (document.getElementById('mmoPlayerName').value || 'Red').trim().slice(0, 20) || 'Red';
      const cfg = window.getRadicalRedState ? window.getRadicalRedState() : {};
      const starters = cfg.starters || [{ num: 1, level: 5 }, { num: 4, level: 5 }, { num: 7, level: 5 }];
      const chosen = starters[selectedStarterIdx] || starters[0];
      if (!mmo.party || mmo.party.length === 0) {
        mmo.party = [buildPartyMon(chosen.num, chosen.level || 5, chosen.ability, false)];
      }
      joined = true;
      saveLocalPlayer();
      document.getElementById('mmoSetupCard').classList.add('hidden');
      document.getElementById('mmoGameArea').classList.remove('hidden');
      renderMmoMap();
      renderMyPartyAndNearby();
      syncMmo();
    });

    document.getElementById('btnMmoLeave')?.addEventListener('click', () => {
      joined = false;
      fetch('/api/mmo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', id: mmo.id })
      }).catch(() => {});
      document.getElementById('mmoGameArea').classList.add('hidden');
      document.getElementById('mmoSetupCard').classList.remove('hidden');
    });

    document.getElementById('btnMmoHealParty')?.addEventListener('click', () => {
      mmo.party.forEach(mon => { mon.hp = mon.maxHp; });
      saveLocalPlayer();
      renderMyPartyAndNearby();
      syncMmo();
    });

    document.getElementById('btnMmoSearchGrass')?.addEventListener('click', triggerWildEncounter);
    document.getElementById('btnRefreshPlayers')?.addEventListener('click', syncMmo);
    document.getElementById('btnCloseMmoBattle')?.addEventListener('click', () => {
      wildBattle = null;
      activePvpId = null;
      document.getElementById('mmoBattleModal').classList.add('hidden');
    });

    document.querySelectorAll('.dpad-btn').forEach(btn => {
      btn.addEventListener('click', () => movePlayer(btn.dataset.dir));
    });

    document.addEventListener('keydown', (e) => {
      if (!joined) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const map = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
      if (map[e.key]) {
        e.preventDefault();
        movePlayer(map[e.key]);
      }
    });

    document.querySelector('.tab-btn[data-tab="playonline"]')?.addEventListener('click', renderSetupScreen);
    document.querySelector('.tab-btn[data-tab="players"]')?.addEventListener('click', syncMmo);

    renderSetupScreen();
    syncMmo();
    syncTimer = setInterval(syncMmo, 1500);
  }

  initMmo();
})();
