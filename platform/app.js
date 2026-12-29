(() => {
  'use strict';

  const STORAGE_KEY = 'radical_red_config_v8';
  const COLLAB_NAME_KEY = 'firered_origins_collab_name';
  let selectedStarterRegion = 'kanto';
  const POKEMON_LIST = window.POKEMON_1025 || [];
  const POKEMON_BY_NUM = new Map();
  const POKEMON_BY_ID = new Map();
  POKEMON_LIST.forEach(p => {
    if (!p.regionForm && !POKEMON_BY_NUM.has(p.num)) POKEMON_BY_NUM.set(p.num, p);
    POKEMON_BY_ID.set(p.id, p);
  });
  const POKEMON_MAP = {
    get(key) {
      if (typeof key === 'string' && POKEMON_BY_ID.has(key)) return POKEMON_BY_ID.get(key);
      return POKEMON_BY_NUM.get(Number(key)) || POKEMON_BY_ID.get(key);
    }
  };
  function monKey(p) { return p.regionForm ? p.id : p.num; }

  let localSyncVersion = 0;
  let activeTabName = 'starters';
  let collabName = localStorage.getItem(COLLAB_NAME_KEY) || ('Designer-' + Math.floor(100 + Math.random() * 900));

  const TYPE_COLORS = {
    Normal: '#9ca3af', Fire: '#ef4444', Water: '#3b82f6', Electric: '#eab308',
    Grass: '#22c55e', Ice: '#06b6d4', Fighting: '#c2410c', Poison: '#a855f7',
    Ground: '#d97706', Flying: '#60a5fa', Psychic: '#ec4899', Bug: '#84cc16',
    Rock: '#a16207', Ghost: '#6366f1', Dragon: '#7c3aed', Dark: '#475569',
    Steel: '#64748b', Fairy: '#f472b6'
  };

  // Ensure ALL Mega Stones & ALL 2,222 Pokemon items are available in FIRERED_ITEMS
  (function syncAllMegaStonesIntoItems() {
    const items = window.FIRERED_ITEMS || [];
    const existing = new Set(items.map(it => it.name.toLowerCase()));
    (window.FIRERED_MEGAS || []).forEach(m => {
      const stone = m.requiredItem;
      if (stone && stone !== 'Dragon Ascent' && stone !== 'Battle Bond' && !existing.has(stone.toLowerCase())) {
        existing.add(stone.toLowerCase());
        items.push({
          id: stone.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          name: stone,
          category: 'Mega Stones',
          defaultPrice: 3000
        });
      }
    });
    (window.ALL_POKEMON_ITEMS || []).forEach(it => {
      if (!existing.has(it.name.toLowerCase())) {
        existing.add(it.name.toLowerCase());
        items.push(it);
      }
    });
  })();

  const DEFAULT_REGIONAL_STARTERS = {
    kanto:  [{ num: 1, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 4, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 7, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    johto:  [{ num: 152, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 155, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 158, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    hoenn:  [{ num: 252, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 255, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 258, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    sinnoh: [{ num: 387, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 390, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 393, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    unova:  [{ num: 495, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 498, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 501, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    kalos:  [{ num: 650, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 653, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 656, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    alola:  [{ num: 722, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 725, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 728, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    galar:  [{ num: 810, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 813, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 816, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }],
    paldea: [{ num: 906, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 909, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }, { num: 912, level: 5, shinyPreview: false, genderMode: '87.5-12.5', malePercent: 87.5 }]
  };

  // App State
  let state = loadState();
  let selectedZoneId = state.zones[0]?.id || 'route-1';
  let selectedTrainerId = state.trainers[0]?.id || 'brock';
  let selectedMartId = state.marts[0]?.id || 'mart-viridian';
  let selectedMoveMonNum = 4; // Charmander default
  let spriteStyle = 'gen5'; // 'gen5' | 'ani'
  let globalShiny = false;
  let dexLimit = 60;
  let simStats = { rolls: 0, shinies: 0 };

  // Picker modal state
  let pickerMode = null; // { type: 'starter', index: number } | { type: 'add-starter' } | { type: 'zone', zoneId: string }

  function buildDefaultState(skipPreset = false) {
    if (!skipPreset && window.PRESET_STATE) {
      return normalizeAndHydrateState(JSON.parse(JSON.stringify(window.PRESET_STATE)));
    }
    return {
      starters: JSON.parse(JSON.stringify(DEFAULT_REGIONAL_STARTERS.kanto)),
      regionalStarters: JSON.parse(JSON.stringify(DEFAULT_REGIONAL_STARTERS)),
      shinyDenominator: 4096,
      shinyCharm: false,
      zones: (window.FIRERED_LOCATIONS || []).map(z => ({
        id: z.id,
        name: z.name,
        subtitle: z.subtitle,
        region: z.region,
        terrain: z.terrain,
        x: z.x,
        y: z.y,
        custom: false,
        encounters: (z.defaultEncounters || []).map(e => ({
          ...e,
          genderMode: e.genderMode || '50-50',
          malePercent: e.malePercent ?? 50
        })),
        fixedEncounters: (z.defaultFixed || []).map(f => ({ ...f }))
      })),
      trainers: (window.FIRERED_TRAINERS || []).map(t => ({
        ...t,
        custom: false,
        party: (t.party || []).map(m => ({ ...m, moves: Array.isArray(m.moves) ? [...m.moves] : [] }))
      })),
      marts: (window.FIRERED_MARTS || []).map(m => ({
        ...m,
        custom: false,
        items: (m.items || []).map(it => ({ ...it }))
      })),
      mapItems: (window.FIRERED_MAP_ITEMS || []).map(it => ({ ...it })),
      learnsets: JSON.parse(JSON.stringify(window.DEFAULT_LEARNSETS || {})),
      customMoves: [],
      keyStoneSource: 'lavender-gramps',
      enabledMegas: (window.FIRERED_MEGAS || []).map(m => m.id)
    };
  }

  function getDefaultMovesForMon(monKeyOrNum, level = 50) {
    const ls = (window.DEFAULT_LEARNSETS || {})[String(monKeyOrNum)] || [];
    const eligible = ls.filter(m => m.level <= level).map(m => m.move);
    const chosen = [];
    for (let i = eligible.length - 1; i >= 0 && chosen.length < 4; i--) {
      if (!chosen.includes(eligible[i])) chosen.unshift(eligible[i]);
    }
    return chosen.length ? chosen : ['Tackle', 'Growl'];
  }

  function normalizeAndHydrateState(parsed) {
    const def = buildDefaultState(true);
    if (!parsed || typeof parsed !== 'object') return def;

    const defaultLocMap = new Map((window.FIRERED_LOCATIONS || []).map(l => [l.id, l]));
    const defaultTrainerMap = new Map((window.FIRERED_TRAINERS || []).map(t => [t.id, t]));

    if (Array.isArray(parsed.starters) && parsed.starters.length) {
      parsed.starters = parsed.starters.map(s => ({
        ...s,
        genderMode: s.genderMode || '87.5-12.5',
        malePercent: s.malePercent ?? 87.5
      }));
    } else {
      parsed.starters = def.starters;
    }

    if (Array.isArray(parsed.zones) && parsed.zones.length) {
      parsed.zones = parsed.zones.map(z => {
        const defLoc = defaultLocMap.get(z.id);
        return {
          ...z,
          encounters: (z.encounters || []).map(e => ({
            ...e,
            genderMode: e.genderMode || '50-50',
            malePercent: e.malePercent ?? 50
          })),
          fixedEncounters: Array.isArray(z.fixedEncounters)
            ? z.fixedEncounters
            : (defLoc?.defaultFixed || []).map(f => ({ ...f }))
        };
      });
    } else {
      parsed.zones = def.zones;
    }

    if (Array.isArray(parsed.trainers) && parsed.trainers.length) {
      parsed.trainers = parsed.trainers.map(t => {
        const defT = defaultTrainerMap.get(t.id);
        return {
          ...t,
          x: t.x ?? defT?.x ?? 50,
          y: t.y ?? defT?.y ?? 50,
          party: (t.party || []).map(m => ({
            ...m,
            moves: (Array.isArray(m.moves) && m.moves.length) ? m.moves : getDefaultMovesForMon(m.num, m.level)
          }))
        };
      });
    } else {
      parsed.trainers = def.trainers;
    }

    if (!Array.isArray(parsed.marts) || !parsed.marts.length) {
      parsed.marts = def.marts;
    }
    if (!Array.isArray(parsed.mapItems) || !parsed.mapItems.length) {
      parsed.mapItems = def.mapItems;
    }

    // Always preserve all 1,083 default learnsets unless explicitly edited
    parsed.learnsets = {
      ...(window.DEFAULT_LEARNSETS || {}),
      ...(parsed.learnsets && typeof parsed.learnsets === 'object' ? parsed.learnsets : {})
    };

    if (!parsed.regionalStarters || typeof parsed.regionalStarters !== 'object') {
      parsed.regionalStarters = JSON.parse(JSON.stringify(DEFAULT_REGIONAL_STARTERS));
      parsed.regionalStarters.kanto = parsed.starters;
    }
    if (!Array.isArray(parsed.customMoves)) parsed.customMoves = [];
    if (!parsed.keyStoneSource) parsed.keyStoneSource = 'lavender-gramps';
    if (!Array.isArray(parsed.enabledMegas)) parsed.enabledMegas = def.enabledMegas;
    return parsed;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.starters) && Array.isArray(parsed.zones)) {
          return normalizeAndHydrateState(parsed);
        }
      }
    } catch (_) {}
    return buildDefaultState();
  }

  function saveState(customPatch = null, note = null) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const el = document.getElementById('syncStatusText');
      if (el) el.textContent = 'Saved & syncing...';
    } catch (_) {}
    updateBadges();
    pushSync(customPatch, note);
  }

  function buildActiveSectionPatch() {
    if (activeTabName === 'starters') {
      return { patch: { starters: state.starters, regionalStarters: state.regionalStarters }, note: `updated ${selectedStarterRegion} Starters` };
    }
    if (activeTabName === 'shiny') {
      return { patch: { shinyDenominator: state.shinyDenominator, shinyCharm: state.shinyCharm }, note: `set Shiny Odds 1/${state.shinyDenominator}` };
    }
    if (activeTabName === 'grass') {
      const z = state.zones.find(x => x.id === selectedZoneId);
      if (z) return { patch: { zones: [z] }, note: `updated ${z.name}` };
    }
    if (activeTabName === 'trainers' || activeTabName === 'worldmap') {
      const t = state.trainers.find(x => x.id === selectedTrainerId);
      const patch = {};
      if (t) patch.trainers = [t];
      if (activeTabName === 'worldmap') patch.mapItems = state.mapItems;
      return { patch, note: 'updated World Map / Trainer' };
    }
    if (activeTabName === 'marts') {
      const m = state.marts.find(x => x.id === selectedMartId);
      if (m) return { patch: { marts: [m] }, note: `updated ${m.name}` };
    }
    if (activeTabName === 'moves') {
      const key = String(selectedMoveMonNum);
      const p = POKEMON_MAP.get(selectedMoveMonNum);
      return {
        patch: { learnsets: { [key]: state.learnsets[key] || [] }, customMoves: state.customMoves },
        note: `updated ${p ? p.name : '#' + key} moves`
      };
    }
    if (activeTabName === 'megas') {
      return {
        patch: { keyStoneSource: state.keyStoneSource, enabledMegas: state.enabledMegas },
        note: 'updated Megas & Key Stone'
      };
    }
    return { patch: state, note: 'updated project' };
  }

  async function pushSync(customPatch = null, customNote = null) {
    try {
      const auto = buildActiveSectionPatch();
      const body = {
        user: collabName,
        section: activeTabName,
        note: customNote || auto.note,
        patch: customPatch || auto.patch
      };
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        const data = await res.json();
        const el = document.getElementById('syncStatusText');
        if (data.cloudEnabled === false) {
          if (el) el.textContent = 'Local save only (connect Redis on Vercel for cloud sync)';
          return;
        }
        localSyncVersion = data.version || localSyncVersion;
        if (el) el.textContent = `Auto-saved & synced (v${localSyncVersion})`;
      }
    } catch (_) {
      const el = document.getElementById('syncStatusText');
      if (el) el.textContent = 'Saved locally (offline)';
    }
  }

  function getSpriteUrl(pokemon, isShiny = false) {
    const sid = pokemon.spriteId || 'bulbasaur';
    if (spriteStyle === 'ani') {
      return isShiny
        ? `https://play.pokemonshowdown.com/sprites/ani-shiny/${sid}.gif`
        : `https://play.pokemonshowdown.com/sprites/ani/${sid}.gif`;
    }
    return isShiny
      ? `https://play.pokemonshowdown.com/sprites/gen5-shiny/${sid}.png`
      : `https://play.pokemonshowdown.com/sprites/gen5/${sid}.png`;
  }

  function spriteImgHtml(pokemon, isShiny = false, small = false) {
    const sid = pokemon.spriteId || 'bulbasaur';
    const url = getSpriteUrl(pokemon, isShiny);
    const fb1 = isShiny
      ? `https://play.pokemonshowdown.com/sprites/gen5-shiny/${sid}.png`
      : `https://play.pokemonshowdown.com/sprites/gen5/${sid}.png`;
    const fb2 = isShiny
      ? `https://play.pokemonshowdown.com/sprites/home-shiny/${sid}.png`
      : `https://play.pokemonshowdown.com/sprites/home/${sid}.png`;
    const cls = `${small ? 'pkmn-sprite-sm' : 'pkmn-sprite'} ${spriteStyle === 'ani' ? 'ani' : ''}`;
    return `<img class="${cls}" src="${url}" alt="${pokemon.name}" loading="lazy" data-fb1="${fb1}" data-fb2="${fb2}" onerror="if(!this.dataset.step){this.dataset.step='1';if(this.src!==this.dataset.fb1){this.src=this.dataset.fb1;return;}}if(this.dataset.step==='1'){this.dataset.step='2';if(this.src!==this.dataset.fb2){this.src=this.dataset.fb2;return;}}" />`;
  }

  function typeBadgesHtml(types) {
    return (types || [])
      .map(t => `<span class="type-badge" style="background:${TYPE_COLORS[t] || '#64748b'}">${t}</span>`)
      .join('');
  }

  function formatNum(n) {
    return '#' + String(n).padStart(4, '0');
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2600);
  }

  function getGenderSummary(item) {
    const mode = item.genderMode || '50-50';
    if (mode === 'genderless') return { mode: 'genderless', male: 0, female: 0, label: 'Genderless' };
    if (mode === '100-0') return { mode: '100-0', male: 100, female: 0, label: '100% ♂' };
    if (mode === '0-100') return { mode: '0-100', male: 0, female: 100, label: '100% ♀' };
    if (mode === '87.5-12.5') return { mode: '87.5-12.5', male: 87.5, female: 12.5, label: '87.5% ♂ / 12.5% ♀' };
    if (mode === '25-75') return { mode: '25-75', male: 25, female: 75, label: '25% ♂ / 75% ♀' };
    if (mode === '50-50') return { mode: '50-50', male: 50, female: 50, label: '50% ♂ / 50% ♀' };
    const m = Math.max(0, Math.min(100, Number(item.malePercent) ?? 50));
    return { mode: 'custom', male: m, female: Number((100 - m).toFixed(1)), label: `${m}% ♂ / ${(100 - m).toFixed(1)}% ♀` };
  }

  function genderControlHtml(item) {
    const g = getGenderSummary(item);
    return `
      <div class="enc-gender-box">
        <select class="enc-gender-select" title="Gender Probability">
          <option value="50-50" ${g.mode === '50-50' ? 'selected' : ''}>50% ♂ / 50% ♀</option>
          <option value="87.5-12.5" ${g.mode === '87.5-12.5' ? 'selected' : ''}>87.5% ♂ / 12.5% ♀</option>
          <option value="25-75" ${g.mode === '25-75' ? 'selected' : ''}>25% ♂ / 75% ♀</option>
          <option value="100-0" ${g.mode === '100-0' ? 'selected' : ''}>100% ♂ (Male Only)</option>
          <option value="0-100" ${g.mode === '0-100' ? 'selected' : ''}>100% ♀ (Female Only)</option>
          <option value="genderless" ${g.mode === 'genderless' ? 'selected' : ''}>Genderless (—)</option>
          <option value="custom" ${g.mode === 'custom' ? 'selected' : ''}>Custom % ♂ / ♀</option>
        </select>
        ${g.mode === 'custom' ? `
          <div class="enc-gender-custom">
            <span class="gender-m">♂</span>
            <input type="number" min="0" max="100" step="0.5" value="${g.male}" class="gender-male-input" />%
            <span class="gender-f">♀ ${g.female}%</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  function bindGenderControl(container, item, onChange) {
    const sel = container.querySelector('.enc-gender-select');
    if (sel) {
      sel.addEventListener('change', (e) => {
        const val = e.target.value;
        item.genderMode = val;
        if (val === '50-50') item.malePercent = 50;
        else if (val === '87.5-12.5') item.malePercent = 87.5;
        else if (val === '25-75') item.malePercent = 25;
        else if (val === '100-0') item.malePercent = 100;
        else if (val === '0-100') item.malePercent = 0;
        else if (val === 'genderless') item.malePercent = 0;
        saveState();
        onChange();
      });
    }
    const customInput = container.querySelector('.gender-male-input');
    if (customInput) {
      customInput.addEventListener('change', (e) => {
        item.malePercent = Math.max(0, Math.min(100, Number(e.target.value) || 0));
        saveState();
        onChange();
      });
    }
  }

  function getDefaultAbilitiesForMon(p) {
    const abs = (p && Array.isArray(p.abilities) && p.abilities.length) ? p.abilities : ['Overgrow'];
    return abs;
  }

  function ensureEncounterAbilityWeights(enc, p) {
    if (Array.isArray(enc.abilityWeights) && enc.abilityWeights.length > 0) return enc.abilityWeights;
    const abs = getDefaultAbilitiesForMon(p);
    const each = Math.floor(100 / abs.length);
    enc.abilityWeights = abs.map((ab, i) => ({
      ability: ab,
      percent: i === abs.length - 1 ? 100 - each * (abs.length - 1) : each
    }));
    return enc.abilityWeights;
  }

  function singleAbilitySelectHtml(pokemon, currentAbility, cssClass) {
    const abs = [...getDefaultAbilitiesForMon(pokemon)];
    if (currentAbility && !abs.includes(currentAbility)) abs.push(currentAbility);
    const chosen = currentAbility || abs[0];
    return `
      <select class="${cssClass}" title="Ability">
        ${abs.map(ab => `<option value="${ab}" ${chosen === ab ? 'selected' : ''}>${ab}</option>`).join('')}
        <option value="__custom__">+ Custom Ability...</option>
      </select>
    `;
  }

  function bindSingleAbilitySelect(container, cssClass, obj, onChange) {
    const sel = container.querySelector('.' + cssClass);
    if (!sel) return;
    sel.addEventListener('change', (e) => {
      if (e.target.value === '__custom__') {
        openAbilityPicker((pickedAbility) => {
          obj.ability = pickedAbility;
          saveState();
          onChange();
        });
      } else {
        obj.ability = e.target.value;
        saveState();
      }
    });
  }

  let abilityPickerCallback = null;

  function openAbilityPicker(onSelect) {
    abilityPickerCallback = onSelect;
    document.getElementById('abilitySearchInput').value = '';
    document.getElementById('customAbilityCreateInput').value = '';
    document.getElementById('abilityPickerModal').classList.remove('hidden');
    renderAbilityPickerGrid();
    document.getElementById('abilitySearchInput').focus();
  }

  function renderAbilityPickerGrid() {
    const q = (document.getElementById('abilitySearchInput').value || '').toLowerCase().trim();
    const list = (window.FIRERED_ABILITIES || []).filter(ab => !q || ab.toLowerCase().includes(q));
    const grid = document.getElementById('abilityPickerGrid');
    grid.innerHTML = '';
    list.slice(0, 120).forEach(ab => {
      const btn = document.createElement('button');
      btn.className = 'picker-item';
      btn.innerHTML = `<span class="picker-item-name">${ab}</span>`;
      btn.addEventListener('click', () => {
        document.getElementById('abilityPickerModal').classList.add('hidden');
        if (abilityPickerCallback) abilityPickerCallback(ab);
      });
      grid.appendChild(btn);
    });
  }

  function initAbilityPickerModal() {
    document.getElementById('btnCloseAbilityPicker')?.addEventListener('click', () => {
      document.getElementById('abilityPickerModal').classList.add('hidden');
    });
    document.getElementById('abilityPickerModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'abilityPickerModal') document.getElementById('abilityPickerModal').classList.add('hidden');
    });
    document.getElementById('abilitySearchInput')?.addEventListener('input', renderAbilityPickerGrid);
    document.getElementById('btnUseCustomAbilityName')?.addEventListener('click', () => {
      const val = document.getElementById('customAbilityCreateInput').value.trim();
      if (!val) return;
      document.getElementById('abilityPickerModal').classList.add('hidden');
      if (abilityPickerCallback) abilityPickerCallback(val);
    });
  }

  function rollAbility(enc, p) {
    const weights = ensureEncounterAbilityWeights(enc, p);
    const total = weights.reduce((a, w) => a + (Number(w.percent) || 0), 0);
    if (total <= 0) return weights[0]?.ability || '';
    let r = Math.random() * total;
    for (const w of weights) {
      r -= (Number(w.percent) || 0);
      if (r <= 0) return w.ability;
    }
    return weights[0]?.ability || '';
  }

  function rollGender(item) {
    const g = getGenderSummary(item);
    if (g.mode === 'genderless') return { symbol: '—', cls: 'gender-n' };
    const isMale = Math.random() * 100 < g.male;
    return isMale ? { symbol: '♂', cls: 'gender-m' } : { symbol: '♀', cls: 'gender-f' };
  }

  function updateBadges() {
    document.getElementById('tabBadgeStarters').textContent = state.starters.length;
    document.getElementById('tabBadgeZones').textContent = state.zones.length;
    document.getElementById('tabBadgeTrainers').textContent = state.trainers.length;
    document.getElementById('tabBadgeMarts').textContent = state.marts.length;
    const mapBadge = document.getElementById('tabBadgeMapPins');
    if (mapBadge) mapBadge.textContent = (state.trainers?.length || 0) + (state.mapItems?.length || 0);
    document.getElementById('tabBadgeMoves').textContent = Object.keys(state.learnsets || {}).length;
    document.getElementById('tabBadgeMegas').textContent = (state.enabledMegas || []).length;
    const dexBadge = document.getElementById('tabBadgeDex');
    if (dexBadge) dexBadge.textContent = POKEMON_LIST.length;
    document.getElementById('tabBadgeShiny').textContent = `1/${state.shinyDenominator}`;
  }

  // ==================== TABS ====================
  function initTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        activeTabName = btn.dataset.tab;
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
        if (btn.dataset.tab === 'shiny') {
          populateSimZoneSelect();
        }
      });
    });
  }

  // ==================== TOPBAR CONTROLS ====================
  function initTopbar() {
    document.getElementById('btnSpriteGen5').addEventListener('click', () => setSpriteStyle('gen5'));
    document.getElementById('btnSpriteAni').addEventListener('click', () => setSpriteStyle('ani'));

    document.getElementById('btnGlobalShiny').addEventListener('click', () => {
      globalShiny = !globalShiny;
      document.getElementById('globalShinyLabel').textContent = globalShiny ? 'ON' : 'OFF';
      document.getElementById('btnGlobalShiny').classList.toggle('active', globalShiny);
      renderAll();
    });

    document.getElementById('btnExport').addEventListener('click', exportConfig);
    document.getElementById('importFileInput').addEventListener('change', importConfig);
    document.getElementById('btnReset').addEventListener('click', () => {
      if (confirm('Reset all starters, grass encounters, and shiny odds to FireRed defaults?')) {
        state = buildDefaultState();
        selectedZoneId = state.zones[0].id;
        saveState();
        renderAll();
        showToast('Reset to FireRed defaults');
      }
    });
  }

  function setSpriteStyle(style) {
    spriteStyle = style;
    document.getElementById('btnSpriteGen5').classList.toggle('active', style === 'gen5');
    document.getElementById('btnSpriteAni').classList.toggle('active', style === 'ani');
    renderAll();
  }

  function exportConfig() {
    const effectiveProb = getEffectiveShinyProbability();
    const payload = {
      gameTitle: 'Pokemon FireRed Origins',
      exportedAt: new Date().toISOString(),
      shinyConfig: {
        baseDenominator: state.shinyDenominator,
        shinyCharm: state.shinyCharm,
        effectiveProbability: Number(effectiveProb.toFixed(6)),
        effectiveOddsText: `1 / ${Math.round(1 / effectiveProb)}`
      },
      starters: state.starters.map((s, idx) => {
        const p = POKEMON_MAP.get(s.num);
        const g = getGenderSummary(s);
        return {
          slot: idx + 1,
          num: s.num,
          name: p ? p.name : 'Unknown',
          spriteId: p ? p.spriteId : '',
          level: s.level,
          ability: s.ability || '',
          genderProbability: { mode: g.mode, malePercent: g.male, femalePercent: g.female }
        };
      }),
      regionalStarters: Object.fromEntries(
        Object.entries(state.regionalStarters || {}).map(([reg, arr]) => [
          reg,
          (arr || []).map((s, idx) => {
            const p = POKEMON_MAP.get(s.num);
            return { slot: idx + 1, num: s.num, name: p ? p.name : 'Unknown', level: s.level, ability: s.ability || '' };
          })
        ])
      ),
      zones: state.zones.map(z => {
        const totalW = z.encounters.reduce((acc, e) => acc + (Number(e.weight) || 0), 0);
        return {
          id: z.id,
          name: z.name,
          subtitle: z.subtitle,
          region: z.region,
          terrain: z.terrain,
          encounters: z.encounters.map(e => {
            const p = POKEMON_MAP.get(e.num);
            const g = getGenderSummary(e);
            return {
              num: e.num,
              name: p ? p.name : 'Unknown',
              spriteId: p ? p.spriteId : '',
              weight: e.weight,
              chancePercent: totalW > 0 ? Number(((e.weight / totalW) * 100).toFixed(2)) : 0,
              minLv: e.minLv,
              maxLv: e.maxLv,
              genderProbability: { mode: g.mode, malePercent: g.male, femalePercent: g.female }
            };
          }),
          fixedEncounters: (z.fixedEncounters || []).map(f => {
            const p = POKEMON_MAP.get(f.num);
            const g = getGenderSummary(f);
            return {
              num: f.num,
              name: p ? p.name : 'Unknown',
              spriteId: p ? p.spriteId : '',
              level: f.level,
              shinyRule: f.shinyRule || 'global',
              oneTime: f.oneTime !== false,
              genderProbability: { mode: g.mode, malePercent: g.male, femalePercent: g.female }
            };
          })
        };
      }),
      trainers: (state.trainers || []).map(t => ({
        id: t.id,
        name: t.name,
        title: t.title,
        location: t.location,
        category: t.category,
        party: (t.party || []).map(m => {
          const p = POKEMON_MAP.get(m.num);
          return {
            num: m.num,
            name: p ? p.name : 'Unknown',
            level: m.level,
            heldItem: m.heldItem || 'None',
            shiny: Boolean(m.shiny)
          };
        })
      })),
      pokemarts: (state.marts || []).map(m => ({
        id: m.id,
        name: m.name,
        location: m.location,
        items: (m.items || []).map(it => ({
          id: it.id,
          name: it.name,
          price: Number(it.price) || 0
        }))
      })),
      customMoves: state.customMoves || [],
      learnsets: state.learnsets || {},
      megaEvolution: {
        keyStoneSource: state.keyStoneSource || 'lavender-gramps',
        enabledMegas: state.enabledMegas || []
      }
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'firered_origins_config.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported firered_origins_config.json');
  }

  function importConfig(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.starters) || !Array.isArray(data.zones)) {
          throw new Error('Invalid config format');
        }
        state = {
          starters: data.starters.map(s => ({
            num: Number(s.num) || 1,
            level: Number(s.level) || 5,
            shinyPreview: false,
            genderMode: s.genderProbability?.mode || '87.5-12.5',
            malePercent: s.genderProbability?.malePercent ?? 87.5
          })),
          shinyDenominator: Number(data.shinyConfig?.baseDenominator) || 4096,
          shinyCharm: Boolean(data.shinyConfig?.shinyCharm),
          zones: data.zones.map((z, idx) => ({
            id: z.id || `zone-${idx}`,
            name: z.name || `Zone ${idx + 1}`,
            subtitle: z.subtitle || '',
            region: z.region || 'Custom',
            terrain: z.terrain || 'grass',
            x: z.x ?? 50,
            y: z.y ?? 50,
            custom: Boolean(z.custom),
            encounters: (z.encounters || []).map(enc => ({
              num: Number(enc.num) || 1,
              weight: Number(enc.weight) || 10,
              minLv: Number(enc.minLv) || 2,
              maxLv: Number(enc.maxLv) || 5,
              genderMode: enc.genderProbability?.mode || '50-50',
              malePercent: enc.genderProbability?.malePercent ?? 50
            })),
            fixedEncounters: (z.fixedEncounters || []).map(f => ({
              num: Number(f.num) || 150,
              level: Number(f.level) || 50,
              shinyRule: f.shinyRule || 'global',
              oneTime: f.oneTime !== false,
              genderMode: f.genderProbability?.mode || 'genderless',
              malePercent: f.genderProbability?.malePercent ?? 0
            }))
          })),
          trainers: Array.isArray(data.trainers)
            ? data.trainers.map((t, idx) => ({
                id: t.id || `trainer-${idx}`,
                name: t.name || `Trainer ${idx + 1}`,
                title: t.title || '',
                location: t.location || 'Kanto',
                category: t.category || 'Custom',
                custom: Boolean(t.custom),
                party: (t.party || []).map(m => ({
                  num: Number(m.num) || 1,
                  level: Number(m.level) || 10,
                  heldItem: m.heldItem || 'None',
                  shiny: Boolean(m.shiny)
                }))
              }))
            : state.trainers,
          marts: Array.isArray(data.pokemarts)
            ? data.pokemarts.map((m, idx) => ({
                id: m.id || `mart-${idx}`,
                name: m.name || `Mart ${idx + 1}`,
                location: m.location || 'Kanto',
                custom: Boolean(m.custom),
                items: (m.items || []).map(it => ({
                  id: it.id || it.name?.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'item',
                  name: it.name || 'Item',
                  price: Number(it.price) || 0
                }))
              }))
            : state.marts,
          customMoves: Array.isArray(data.customMoves) ? data.customMoves : state.customMoves,
          learnsets: (data.learnsets && typeof data.learnsets === 'object') ? data.learnsets : state.learnsets,
          keyStoneSource: data.megaEvolution?.keyStoneSource || state.keyStoneSource || 'lavender-gramps',
          enabledMegas: Array.isArray(data.megaEvolution?.enabledMegas) ? data.megaEvolution.enabledMegas : state.enabledMegas
        };
        selectedZoneId = state.zones[0]?.id || '';
        selectedTrainerId = state.trainers[0]?.id || '';
        selectedMartId = state.marts[0]?.id || '';
        saveState();
        renderAll();
        showToast('Imported configuration!');
      } catch (err) {
        alert('Could not import JSON: ' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  }

  // ==================== TAB 1: STARTERS (ALL 9 REGIONS) ====================
  function getActiveStartersList() {
    if (!state.regionalStarters) state.regionalStarters = JSON.parse(JSON.stringify(DEFAULT_REGIONAL_STARTERS));
    if (!state.regionalStarters[selectedStarterRegion]) {
      state.regionalStarters[selectedStarterRegion] = JSON.parse(JSON.stringify(DEFAULT_REGIONAL_STARTERS[selectedStarterRegion] || DEFAULT_REGIONAL_STARTERS.kanto));
    }
    if (selectedStarterRegion === 'kanto') state.starters = state.regionalStarters.kanto;
    return state.regionalStarters[selectedStarterRegion];
  }

  function renderStarters() {
    const sel = document.getElementById('starterRegionSelect');
    if (sel) sel.value = selectedStarterRegion;
    const grid = document.getElementById('startersGrid');
    grid.innerHTML = '';

    const activeList = getActiveStartersList();
    activeList.forEach((slot, idx) => {
      const p = POKEMON_MAP.get(slot.num) || POKEMON_LIST[0];
      const isShiny = globalShiny || slot.shinyPreview;
      const bst = Object.values(p.baseStats || {}).reduce((a, b) => a + b, 0);

      const card = document.createElement('div');
      card.className = 'starter-card';
      card.innerHTML = `
        <span class="starter-slot-label">Starter #${idx + 1}</span>
        ${activeList.length > 1 ? `<button class="starter-remove-btn" title="Remove slot">✕</button>` : ''}
        <div class="starter-pedestal">
          ${spriteImgHtml(p, isShiny, false)}
        </div>
        <div class="starter-name">${p.name} ${isShiny ? '✨' : ''}</div>
        <div class="starter-num">${formatNum(p.num)} • Gen ${p.gen}</div>
        <div class="types-row">${typeBadgesHtml(p.types)}</div>
        <div class="starter-stats-line">BST: <strong>${bst}</strong> • HP ${p.baseStats?.hp ?? '-'} / Atk ${p.baseStats?.atk ?? '-'} / Spe ${p.baseStats?.spe ?? '-'}</div>
        <div class="starter-controls">
          <div class="starter-level-row">
            <span>Starting Level</span>
            <input type="number" min="1" max="100" value="${slot.level}" class="starter-lv-input" />
          </div>
          <div class="starter-level-row">
            <span>Ability</span>
            ${singleAbilitySelectHtml(p, slot.ability, 'starter-ab-select')}
          </div>
          ${genderControlHtml(slot)}
          <div class="starter-btn-row">
            <button class="btn btn-sm btn-secondary btn-toggle-shiny">✨ Shiny</button>
            <button class="btn btn-sm btn-primary btn-change-starter">Change Pokémon</button>
          </div>
        </div>
      `;

      bindGenderControl(card, slot, renderStarters);
      bindSingleAbilitySelect(card, 'starter-ab-select', slot, renderStarters);

      const removeBtn = card.querySelector('.starter-remove-btn');
      if (removeBtn) {
        removeBtn.addEventListener('click', () => {
          activeList.splice(idx, 1);
          saveState();
          renderStarters();
        });
      }

      card.querySelector('.starter-lv-input').addEventListener('change', (e) => {
        slot.level = Math.max(1, Math.min(100, Number(e.target.value) || 5));
        saveState();
      });

      card.querySelector('.btn-toggle-shiny').addEventListener('click', () => {
        slot.shinyPreview = !slot.shinyPreview;
        renderStarters();
      });

      card.querySelector('.btn-change-starter').addEventListener('click', () => {
        openPicker({ type: 'starter', index: idx }, `Replace Starter #${idx + 1}`, 'Pick any of the 1,025 Pokémon');
      });

      grid.appendChild(card);
    });
  }

  document.getElementById('starterRegionSelect')?.addEventListener('change', (e) => {
    selectedStarterRegion = e.target.value;
    renderStarters();
  });

  document.getElementById('btnAddStarterSlot').addEventListener('click', () => {
    openPicker({ type: 'add-starter' }, 'Add New Starter Slot', 'Pick any Pokémon to add as an extra starter option');
  });

  // ==================== TAB 2: GRASS & ENCOUNTERS ====================
  function renderZonesSidebar() {
    const query = (document.getElementById('zoneSearchInput').value || '').toLowerCase().trim();
    const listEl = document.getElementById('zonesList');
    const mapCanvas = document.getElementById('kantoMapCanvas');

    listEl.innerHTML = '';
    mapCanvas.innerHTML = '';

    state.zones.forEach(z => {
      // Map Pin
      const pin = document.createElement('button');
      pin.className = `map-pin ${z.terrain} ${z.id === selectedZoneId ? 'active' : ''}`;
      pin.style.left = `${z.x}%`;
      pin.style.top = `${z.y}%`;
      pin.title = `${z.name} (${z.encounters.length} species)`;
      pin.addEventListener('click', () => {
        selectedZoneId = z.id;
        renderZonesSidebar();
        renderZoneEditor();
      });
      mapCanvas.appendChild(pin);

      // List Item
      if (query && !z.name.toLowerCase().includes(query) && !z.subtitle.toLowerCase().includes(query)) {
        return;
      }
      const item = document.createElement('button');
      item.className = `zone-item ${z.id === selectedZoneId ? 'active' : ''}`;
      item.innerHTML = `
        <div>
          <div class="zone-item-name">${z.name}</div>
          <div class="zone-item-sub">${z.region} • ${z.terrain}</div>
        </div>
        <span class="zone-count-pill">${z.encounters.length}</span>
      `;
      item.addEventListener('click', () => {
        selectedZoneId = z.id;
        renderZonesSidebar();
        renderZoneEditor();
      });
      listEl.appendChild(item);
    });
  }

  function renderZoneEditor() {
    const zone = state.zones.find(z => z.id === selectedZoneId) || state.zones[0];
    if (!zone) return;
    selectedZoneId = zone.id;

    const header = document.getElementById('zoneEditorHeader');
    header.innerHTML = `
      <div>
        <h2>${zone.name}</h2>
        <div class="muted">${zone.subtitle || 'Custom Encounter Area'} • ${zone.region}</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="terrain-pill ${zone.terrain}">${zone.terrain}</span>
        ${zone.custom ? `<button id="btnDeleteCustomZone" class="btn-delete-row">Delete Route</button>` : ''}
      </div>
    `;
    const delZoneBtn = document.getElementById('btnDeleteCustomZone');
    if (delZoneBtn) {
      delZoneBtn.addEventListener('click', () => {
        if (confirm(`Delete custom route "${zone.name}"?`)) {
          state.zones = state.zones.filter(z => z.id !== zone.id);
          selectedZoneId = state.zones[0]?.id || '';
          saveState();
          renderZonesSidebar();
          renderZoneEditor();
          showToast(`Deleted ${zone.name}`);
        }
      });
    }

    const totalWeight = zone.encounters.reduce((acc, e) => acc + (Number(e.weight) || 0), 0);
    const weightStatus = document.getElementById('weightStatus');
    const isBalanced = Math.abs(totalWeight - 100) < 0.01;
    weightStatus.className = `weight-status ${isBalanced ? 'ok' : 'warn'}`;
    weightStatus.innerHTML = `Total Weight: <strong>${totalWeight}%</strong> ${isBalanced ? '✓' : '(Click Normalize to auto-scale to 100%)'}`;

    const listEl = document.getElementById('zoneEncountersList');
    listEl.innerHTML = '';

    if (zone.encounters.length === 0) {
      listEl.innerHTML = `<div class="empty-sim">No Pokémon in this grass yet. Click <strong>+ Add Pokémon to Grass</strong> to add any of the 1,025 Pokémon!</div>`;
      renderZoneFixedEncounters(zone);
      return;
    }

    zone.encounters.forEach((enc, idx) => {
      const p = POKEMON_MAP.get(enc.num) || POKEMON_LIST[0];
      const pct = totalWeight > 0 ? ((enc.weight / totalWeight) * 100).toFixed(1) : '0.0';

      const abWeights = ensureEncounterAbilityWeights(enc, p);
      const abSummary = abWeights.map(w => `${w.ability} ${w.percent}%`).join(' / ');

      const row = document.createElement('div');
      row.className = 'encounter-row';
      row.innerHTML = `
        <div>${spriteImgHtml(p, globalShiny, true)}</div>
        <div class="enc-info">
          <div class="enc-name">${p.name} <span class="muted">${formatNum(p.num)}</span></div>
          <div class="enc-meta">${typeBadgesHtml(p.types)} <span>• Real Chance: <strong>${pct}%</strong></span></div>
        </div>
        <div class="enc-weight-box">
          <span class="enc-weight-label" title="Relative spawn weight">Weight</span>
          <input type="range" min="1" max="100" value="${enc.weight}" class="enc-slider" />
          <input type="number" min="1" max="1000" value="${enc.weight}" class="enc-weight-num" title="Encounter Weight" />
        </div>
        <div class="enc-levels">
          <span>Lv</span>
          <input type="number" min="1" max="100" value="${enc.minLv}" class="lv-min" title="Min Level" />
          <span>–</span>
          <input type="number" min="1" max="100" value="${enc.maxLv}" class="lv-max" title="Max Level" />
        </div>
        ${genderControlHtml(enc)}
        <button class="btn btn-sm btn-secondary btn-enc-abilities" title="${abSummary}" style="font-size:0.74rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">⚡ Abilities (${abWeights.length})</button>
        <button class="btn-delete-row btn-remove-enc" title="Delete from route">🗑 Delete</button>
      `;

      bindGenderControl(row, enc, renderZoneEditor);
      row.querySelector('.btn-enc-abilities').addEventListener('click', () => openAbilityModal(enc, p));

      const slider = row.querySelector('.enc-slider');
      const numInput = row.querySelector('.enc-weight-num');

      const updateWeight = (val) => {
        enc.weight = Math.max(1, Number(val) || 1);
        slider.value = Math.min(100, enc.weight);
        numInput.value = enc.weight;
        saveState();
        renderZoneEditor();
      };

      slider.addEventListener('change', (e) => updateWeight(e.target.value));
      numInput.addEventListener('change', (e) => updateWeight(e.target.value));

      row.querySelector('.lv-min').addEventListener('change', (e) => {
        enc.minLv = Math.max(1, Math.min(100, Number(e.target.value) || 1));
        if (enc.maxLv < enc.minLv) enc.maxLv = enc.minLv;
        saveState();
        renderZoneEditor();
      });

      row.querySelector('.lv-max').addEventListener('change', (e) => {
        enc.maxLv = Math.max(enc.minLv, Math.min(100, Number(e.target.value) || enc.minLv));
        saveState();
        renderZoneEditor();
      });

      row.querySelector('.btn-remove-enc').addEventListener('click', () => {
        zone.encounters.splice(idx, 1);
        saveState();
        renderZonesSidebar();
        renderZoneEditor();
      });

      listEl.appendChild(row);
    });

    renderZoneFixedEncounters(zone);
  }

  function renderZoneFixedEncounters(zone) {
    const fixedEl = document.getElementById('zoneFixedList');
    if (!fixedEl) return;
    const fixedList = zone.fixedEncounters || [];
    fixedEl.innerHTML = '';

    if (fixedList.length === 0) {
      fixedEl.innerHTML = `<div class="empty-sim">No fixed/legendary Pokémon in ${zone.name}. Click <strong>+ Add Fixed Pokémon</strong> to place a static encounter here (e.g. Mewtwo, Articuno, Snorlax).</div>`;
      return;
    }

    fixedList.forEach((fix, idx) => {
      const p = POKEMON_MAP.get(fix.num) || POKEMON_LIST[149];
      const showShiny = globalShiny || fix.shinyRule === 'always';
      const row = document.createElement('div');
      row.className = 'fixed-row';
      row.innerHTML = `
        <div>${spriteImgHtml(p, showShiny, true)}</div>
        <div class="enc-info">
          <div class="enc-name">${p.name} <span class="muted">${formatNum(p.num)}</span></div>
          <div class="enc-meta">${typeBadgesHtml(p.types)} <label style="display:inline-flex;align-items:center;gap:4px;margin-left:6px;cursor:pointer;"><input type="checkbox" class="fix-onetime" ${fix.oneTime !== false ? 'checked' : ''} /> One-time boss</label></div>
        </div>
        <div class="fixed-field">
          <span>Fixed Level</span>
          <input type="number" min="1" max="100" value="${fix.level || 50}" class="fix-lv" />
        </div>
        <div class="fixed-field">
          <span>Shiny Rule</span>
          <select class="fix-shiny-rule">
            <option value="global" ${fix.shinyRule === 'global' ? 'selected' : ''}>Global Odds</option>
            <option value="always" ${fix.shinyRule === 'always' ? 'selected' : ''}>Always Shiny ✨</option>
            <option value="locked" ${fix.shinyRule === 'locked' ? 'selected' : ''}>Shiny Locked</option>
          </select>
        </div>
        ${genderControlHtml(fix)}
        <button class="btn-delete-row btn-remove-fixed" title="Delete fixed encounter">🗑 Delete</button>
      `;

      bindGenderControl(row, fix, () => renderZoneFixedEncounters(zone));

      row.querySelector('.fix-lv').addEventListener('change', (e) => {
        fix.level = Math.max(1, Math.min(100, Number(e.target.value) || 50));
        saveState();
      });

      row.querySelector('.fix-shiny-rule').addEventListener('change', (e) => {
        fix.shinyRule = e.target.value;
        saveState();
        renderZoneFixedEncounters(zone);
      });

      row.querySelector('.fix-onetime').addEventListener('change', (e) => {
        fix.oneTime = e.target.checked;
        saveState();
      });

      row.querySelector('.btn-remove-fixed').addEventListener('click', () => {
        zone.fixedEncounters.splice(idx, 1);
        saveState();
        renderZoneFixedEncounters(zone);
        showToast(`Removed ${p.name} from ${zone.name}`);
      });

      fixedEl.appendChild(row);
    });
  }

  document.getElementById('zoneSearchInput').addEventListener('input', renderZonesSidebar);

  document.getElementById('btnAddMonToZone').addEventListener('click', () => {
    const zone = state.zones.find(z => z.id === selectedZoneId);
    if (!zone) return;
    openPicker({ type: 'zone', zoneId: zone.id }, `Add Pokémon to ${zone.name}`, 'Click any Pokémon to add it to this grass');
  });

  document.getElementById('btnAddFixedToZone').addEventListener('click', () => {
    const zone = state.zones.find(z => z.id === selectedZoneId);
    if (!zone) return;
    openPicker({ type: 'fixed', zoneId: zone.id }, `Add Fixed / Legendary to ${zone.name}`, 'Pick any Pokémon to place as a static encounter here');
  });

  document.getElementById('btnNormalizeWeights').addEventListener('click', () => {
    const zone = state.zones.find(z => z.id === selectedZoneId);
    if (!zone || zone.encounters.length === 0) return;
    const total = zone.encounters.reduce((a, e) => a + (Number(e.weight) || 0), 0);
    if (total <= 0) return;
    let running = 0;
    zone.encounters.forEach((e, i) => {
      if (i === zone.encounters.length - 1) {
        e.weight = Math.max(1, 100 - running);
      } else {
        e.weight = Math.max(1, Math.round((e.weight / total) * 100));
        running += e.weight;
      }
    });
    saveState();
    renderZoneEditor();
    showToast('Weights normalized to 100%');
  });

  document.getElementById('btnClearZone').addEventListener('click', () => {
    const zone = state.zones.find(z => z.id === selectedZoneId);
    if (!zone) return;
    if (confirm(`Remove all Pokémon from ${zone.name}?`)) {
      zone.encounters = [];
      saveState();
      renderZonesSidebar();
      renderZoneEditor();
    }
  });

  // Custom Zone Modal
  document.getElementById('btnAddCustomZone').addEventListener('click', () => {
    document.getElementById('customZoneModal').classList.remove('hidden');
  });
  document.getElementById('btnCloseCustomZone').addEventListener('click', () => {
    document.getElementById('customZoneModal').classList.add('hidden');
  });
  document.getElementById('btnSaveCustomZone').addEventListener('click', () => {
    const name = document.getElementById('customZoneName').value.trim();
    if (!name) return alert('Please enter a zone name.');
    const subtitle = document.getElementById('customZoneSubtitle').value.trim() || 'Custom Area';
    const terrain = document.getElementById('customZoneTerrain').value;
    const newZone = {
      id: 'custom-' + Date.now(),
      name,
      subtitle,
      region: 'Custom',
      terrain,
      x: 15 + Math.floor(Math.random() * 70),
      y: 15 + Math.floor(Math.random() * 70),
      custom: true,
      encounters: []
    };
    state.zones.unshift(newZone);
    selectedZoneId = newZone.id;
    saveState();
    renderZonesSidebar();
    renderZoneEditor();
    document.getElementById('customZoneName').value = '';
    document.getElementById('customZoneSubtitle').value = '';
    document.getElementById('customZoneModal').classList.add('hidden');
    showToast(`Created ${name}`);
  });

  // ==================== TAB 3: SHINY ODDS & SIMULATOR ====================
  function getEffectiveShinyProbability() {
    const base = 1 / Math.max(1, state.shinyDenominator);
    if (!state.shinyCharm) return base;
    // 3 independent rolls
    return 1 - Math.pow(1 - base, 3);
  }

  function renderShinyConfig() {
    const denomInput = document.getElementById('shinyDenominatorInput');
    const slider = document.getElementById('shinySlider');
    const charmToggle = document.getElementById('shinyCharmToggle');

    denomInput.value = state.shinyDenominator;
    slider.value = Math.min(8192, state.shinyDenominator);
    charmToggle.checked = state.shinyCharm;

    const basePct = (100 / state.shinyDenominator).toFixed(4);
    document.getElementById('shinyFractionDisplay').textContent = `1 / ${state.shinyDenominator}`;
    document.getElementById('shinyPercentDisplay').textContent = `${basePct}% base chance per encounter`;

    const eff = getEffectiveShinyProbability();
    const note = document.getElementById('effectiveOddsNote');
    if (state.shinyCharm) {
      note.textContent = `With Shiny Charm (+2 rolls): Effective odds are ~1 / ${Math.max(1, Math.round(1 / eff))} (${(eff * 100).toFixed(4)}%)`;
    } else {
      note.textContent = '';
    }
  }

  function initShinyControls() {
    const denomInput = document.getElementById('shinyDenominatorInput');
    const slider = document.getElementById('shinySlider');
    const charmToggle = document.getElementById('shinyCharmToggle');

    const updateDenom = (val) => {
      state.shinyDenominator = Math.max(1, Math.min(65536, Number(val) || 4096));
      saveState();
      renderShinyConfig();
    };

    denomInput.addEventListener('change', (e) => updateDenom(e.target.value));
    slider.addEventListener('input', (e) => updateDenom(e.target.value));

    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => updateDenom(btn.dataset.odds));
    });

    charmToggle.addEventListener('change', (e) => {
      state.shinyCharm = e.target.checked;
      saveState();
      renderShinyConfig();
    });

    document.getElementById('btnSimOne').addEventListener('click', () => runSim(1));
    document.getElementById('btnSimTen').addEventListener('click', () => runSim(10));
    document.getElementById('btnSimUntilShiny').addEventListener('click', () => runSimUntilShiny());
  }

  function populateSimZoneSelect() {
    const sel = document.getElementById('simZoneSelect');
    const prev = sel.value;
    sel.innerHTML = '';
    state.zones.forEach(z => {
      const opt = document.createElement('option');
      opt.value = z.id;
      opt.textContent = `${z.name} (${z.encounters.length} species)`;
      sel.appendChild(opt);
    });
    if (prev && state.zones.some(z => z.id === prev)) sel.value = prev;
  }

  function rollOneEncounter(zone) {
    const total = zone.encounters.reduce((a, e) => a + (Number(e.weight) || 0), 0);
    let r = Math.random() * total;
    let chosen = zone.encounters[0];
    for (const enc of zone.encounters) {
      r -= (Number(enc.weight) || 0);
      if (r <= 0) {
        chosen = enc;
        break;
      }
    }
    const p = POKEMON_MAP.get(chosen.num);
    const lv = chosen.minLv + Math.floor(Math.random() * (chosen.maxLv - chosen.minLv + 1));
    const isShiny = Math.random() < getEffectiveShinyProbability();
    const gender = rollGender(chosen);
    const ability = rollAbility(chosen, p);
    return { pokemon: p, lv, isShiny, gender, ability };
  }

  function renderSimCards(results) {
    document.getElementById('simTotalRolls').textContent = simStats.rolls;
    document.getElementById('simTotalShinies').textContent = simStats.shinies;
    const container = document.getElementById('simResults');
    container.innerHTML = results.map(res => `
      <div class="sim-card ${res.isShiny ? 'is-shiny' : ''}">
        ${spriteImgHtml(res.pokemon, res.isShiny, true)}
        <div class="picker-item-name">${res.pokemon.name} <span class="${res.gender.cls}">${res.gender.symbol}</span> ${res.isShiny ? '✨' : ''}</div>
        <div class="sim-lv">Lv. ${res.lv} • ${res.ability || ''} ${res.isShiny ? '• SHINY!' : ''}</div>
      </div>
    `).join('');
  }

  function runSim(count) {
    const zoneId = document.getElementById('simZoneSelect').value;
    const zone = state.zones.find(z => z.id === zoneId);
    if (!zone || zone.encounters.length === 0) {
      return showToast('Selected grass has no Pokémon!');
    }
    const results = [];
    for (let i = 0; i < count; i++) {
      const res = rollOneEncounter(zone);
      simStats.rolls++;
      if (res.isShiny) simStats.shinies++;
      results.push(res);
    }
    renderSimCards(results);
  }

  function runSimUntilShiny() {
    const zoneId = document.getElementById('simZoneSelect').value;
    const zone = state.zones.find(z => z.id === zoneId);
    if (!zone || zone.encounters.length === 0) {
      return showToast('Selected grass has no Pokémon!');
    }
    const MAX_ROLLS = 10000;
    let found = null;
    let attempts = 0;
    const recent = [];
    for (let i = 0; i < MAX_ROLLS; i++) {
      attempts++;
      const res = rollOneEncounter(zone);
      simStats.rolls++;
      if (recent.length > 11) recent.shift();
      recent.push(res);
      if (res.isShiny) {
        simStats.shinies++;
        found = res;
        break;
      }
    }
    renderSimCards(found ? [found] : recent);
    if (found) {
      showToast(`✨ Found Shiny ${found.pokemon.name} in ${attempts} encounters!`);
    } else {
      showToast(`No shiny in ${MAX_ROLLS} encounters — keep hunting!`);
    }
  }

  // ==================== TAB 4: ALL 1025 POKEDEX ====================
  function populateTypeFilters() {
    const types = Object.keys(TYPE_COLORS);
    ['dexTypeFilter', 'pickerTypeFilter', 'moveTypeFilter', 'cmType'].forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      types.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t;
        sel.appendChild(opt);
      });
    });
  }

  function filterPokemon(query, gen, type) {
    const q = (query || '').toLowerCase().trim();
    return POKEMON_LIST.filter(p => {
      if (gen === 'hisui' || gen === 'alola' || gen === 'galar' || gen === 'paldea') {
        if (!(p.regionForm || '').toLowerCase().startsWith(gen)) return false;
      } else if (gen !== 'all' && String(p.gen) !== String(gen)) {
        return false;
      }
      if (type !== 'all' && !p.types.includes(type)) return false;
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchNum = String(p.num) === q.replace('#', '') || formatNum(p.num).includes(q);
        if (!matchName && !matchNum) return false;
      }
      return true;
    });
  }

  function renderPokedex() {
    const q = document.getElementById('dexSearchInput').value;
    const gen = document.getElementById('dexGenFilter').value;
    const type = document.getElementById('dexTypeFilter').value;

    const filtered = filterPokemon(q, gen, type);
    document.getElementById('dexCountLabel').textContent = `Showing ${filtered.length} of ${POKEMON_LIST.length} Pokémon`;

    const slice = filtered.slice(0, dexLimit);
    const grid = document.getElementById('dexGrid');
    grid.innerHTML = '';

    slice.forEach(p => {
      const card = document.createElement('div');
      card.className = 'dex-card';
      card.innerHTML = `
        <span class="dex-card-num">${formatNum(p.num)} • Gen ${p.gen}</span>
        ${spriteImgHtml(p, globalShiny, false)}
        <div class="dex-card-name">${p.name}</div>
        <div class="types-row">${typeBadgesHtml(p.types)}</div>
        <div class="dex-card-actions">
          <button class="btn btn-secondary btn-dex-starter" title="Add as Starter">+ Starter</button>
          <button class="btn btn-primary btn-dex-grass" title="Add to currently selected grass">+ Grass</button>
        </div>
      `;

      card.querySelector('.btn-dex-starter').addEventListener('click', () => {
        state.starters.push({ num: p.num, level: 5, shinyPreview: false });
        saveState();
        renderStarters();
        showToast(`Added ${p.name} as Starter #${state.starters.length}`);
      });

      card.querySelector('.btn-dex-grass').addEventListener('click', () => {
        const zone = state.zones.find(z => z.id === selectedZoneId);
        if (!zone) return;
        addPokemonToZone(zone, p.num);
        showToast(`Added ${p.name} to ${zone.name}`);
      });

      grid.appendChild(card);
    });

    const loadMoreWrap = document.getElementById('dexLoadMoreWrap');
    loadMoreWrap.style.display = filtered.length > dexLimit ? 'block' : 'none';
  }

  function initPokedexFilters() {
    ['dexSearchInput', 'dexGenFilter', 'dexTypeFilter'].forEach(id => {
      document.getElementById(id).addEventListener('input', () => {
        dexLimit = 60;
        renderPokedex();
      });
    });
    document.getElementById('btnDexLoadMore').addEventListener('click', () => {
      dexLimit += 100;
      renderPokedex();
    });
  }

  // ==================== PICKER MODAL ====================
  function openPicker(mode, title, subtitle) {
    pickerMode = mode;
    document.getElementById('pickerTitle').textContent = title;
    document.getElementById('pickerSubtitle').textContent = subtitle;
    document.getElementById('pickerSearchInput').value = '';
    document.getElementById('pickerGenFilter').value = 'all';
    document.getElementById('pickerTypeFilter').value = 'all';
    document.getElementById('pickerModal').classList.remove('hidden');
    renderPickerGrid();
    document.getElementById('pickerSearchInput').focus();
  }

  function closePicker() {
    document.getElementById('pickerModal').classList.add('hidden');
    pickerMode = null;
  }

  function addPokemonToZone(zone, num) {
    const existing = zone.encounters.find(e => e.num === num);
    if (existing) {
      existing.weight += 10;
    } else {
      zone.encounters.push({ num, weight: 20, minLv: 5, maxLv: 10, genderMode: '50-50', malePercent: 50 });
    }
    saveState();
    renderZonesSidebar();
    renderZoneEditor();
  }

  function addFixedPokemonToZone(zone, num) {
    if (!Array.isArray(zone.fixedEncounters)) zone.fixedEncounters = [];
    zone.fixedEncounters.push({
      num,
      level: 50,
      shinyRule: 'global',
      genderMode: 'genderless',
      malePercent: 0,
      oneTime: true
    });
    saveState();
    renderZoneFixedEncounters(zone);
  }

  function renderPickerGrid() {
    const q = document.getElementById('pickerSearchInput').value;
    const gen = document.getElementById('pickerGenFilter').value;
    const type = document.getElementById('pickerTypeFilter').value;

    const filtered = filterPokemon(q, gen, type).slice(0, 120);
    const grid = document.getElementById('pickerGrid');
    grid.innerHTML = '';

    filtered.forEach(p => {
      const btn = document.createElement('button');
      btn.className = 'picker-item';
      btn.innerHTML = `
        <span class="picker-item-num">${formatNum(p.num)}</span>
        ${spriteImgHtml(p, globalShiny, true)}
        <span class="picker-item-name">${p.name}</span>
        <div class="types-row">${typeBadgesHtml(p.types)}</div>
      `;
      btn.addEventListener('click', () => {
        if (!pickerMode) return;
        const k = monKey(p);
        if (pickerMode.type === 'starter') {
          const activeList = getActiveStartersList();
          activeList[pickerMode.index].num = k;
          saveState();
          renderStarters();
          showToast(`${selectedStarterRegion.toUpperCase()} Starter #${pickerMode.index + 1} set to ${p.name}`);
          closePicker();
        } else if (pickerMode.type === 'add-starter') {
          const activeList = getActiveStartersList();
          activeList.push({ num: k, level: 5, shinyPreview: false });
          saveState();
          renderStarters();
          showToast(`Added ${p.name} as ${selectedStarterRegion.toUpperCase()} Starter #${activeList.length}`);
          closePicker();
        } else if (pickerMode.type === 'zone') {
          const zone = state.zones.find(z => z.id === pickerMode.zoneId);
          if (zone) {
            addPokemonToZone(zone, k);
            showToast(`Added ${p.name} to ${zone.name}`);
          }
          closePicker();
        } else if (pickerMode.type === 'fixed') {
          const zone = state.zones.find(z => z.id === pickerMode.zoneId);
          if (zone) {
            addFixedPokemonToZone(zone, k);
            showToast(`Added fixed ${p.name} to ${zone.name}`);
          }
          closePicker();
        } else if (pickerMode.type === 'trainer-add') {
          const tr = state.trainers.find(t => t.id === pickerMode.trainerId);
          if (tr) {
            if (tr.party.length >= 6) {
              showToast('Trainer already has 6 Pokémon!');
            } else {
              tr.party.push({ num: k, level: 20, heldItem: 'None', shiny: false, moves: getDefaultMovesForMon(k, 20) });
              saveState();
              renderTrainersSidebar();
              renderTrainerEditor();
              showToast(`Added ${p.name} to ${tr.name}'s team`);
            }
          }
          closePicker();
        } else if (pickerMode.type === 'trainer-replace') {
          const tr = state.trainers.find(t => t.id === pickerMode.trainerId);
          if (tr && tr.party[pickerMode.index]) {
            tr.party[pickerMode.index].num = k;
            tr.party[pickerMode.index].moves = getDefaultMovesForMon(k, tr.party[pickerMode.index].level);
            saveState();
            renderTrainerEditor();
            showToast(`Updated ${tr.name}'s slot #${pickerMode.index + 1} to ${p.name}`);
          }
          closePicker();
        }
      });
      grid.appendChild(btn);
    });
  }

  function initPickerModal() {
    document.getElementById('btnClosePicker').addEventListener('click', closePicker);
    document.getElementById('pickerModal').addEventListener('click', (e) => {
      if (e.target.id === 'pickerModal') closePicker();
    });
    ['pickerSearchInput', 'pickerGenFilter', 'pickerTypeFilter'].forEach(id => {
      document.getElementById(id).addEventListener('input', renderPickerGrid);
    });
  }

  // ==================== TRAINERS & GYMS ====================
  const HELD_ITEMS_LIST = [
    'None', 'Oran Berry', 'Sitrus Berry', 'Lum Berry', 'Leftovers', 'Focus Sash',
    'Life Orb', 'Choice Band', 'Choice Specs', 'Choice Scarf', 'Assault Vest',
    'Weakness Policy', 'Flame Orb', 'Toxic Orb', 'Loaded Dice', 'Red Card',
    'Smooth Rock', 'Quick Claw', 'Scope Lens',
    'Kangaskhanite', 'Garchompite', 'Lucarionite', 'Mawilite', 'Charizardite X', 'Charizardite Y',
    'Pidgeotite', 'Blastoisinite', 'Venusaurite', 'Gengarite', 'Salamencite', 'Metagrossite', 'Tyranitarite', 'Raichunite X', 'Raichunite Y'
  ];

  function renderTrainersSidebar() {
    const q = (document.getElementById('trainerSearchInput').value || '').toLowerCase().trim();
    const listEl = document.getElementById('trainersList');
    listEl.innerHTML = '';

    state.trainers.forEach(t => {
      if (q && !t.name.toLowerCase().includes(q) && !t.location.toLowerCase().includes(q) && !(t.category || '').toLowerCase().includes(q)) {
        return;
      }
      const btn = document.createElement('button');
      btn.className = `zone-item ${t.id === selectedTrainerId ? 'active' : ''}`;
      btn.innerHTML = `
        <div>
          <div class="zone-item-name">${t.name}</div>
          <div class="zone-item-sub">${t.location} • ${t.category || 'Trainer'}</div>
        </div>
        <span class="zone-count-pill">${t.party.length}/6</span>
      `;
      btn.addEventListener('click', () => {
        selectedTrainerId = t.id;
        renderTrainersSidebar();
        renderTrainerEditor();
      });
      listEl.appendChild(btn);
    });
  }

  function renderTrainerEditor() {
    const tr = state.trainers.find(t => t.id === selectedTrainerId) || state.trainers[0];
    if (!tr) return;
    selectedTrainerId = tr.id;

    document.getElementById('trainerEditorHeader').innerHTML = `
      <div>
        <h2>${tr.name}</h2>
        <div class="muted">${tr.title || 'Trainer'} • ${tr.location}</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="terrain-pill building">${tr.category || 'Trainer'}</span>
        ${tr.custom ? `<button id="btnDeleteCustomTrainer" class="btn-delete-row">Delete Trainer</button>` : ''}
      </div>
    `;

    const delBtn = document.getElementById('btnDeleteCustomTrainer');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (confirm(`Delete trainer "${tr.name}"?`)) {
          state.trainers = state.trainers.filter(t => t.id !== tr.id);
          selectedTrainerId = state.trainers[0]?.id || '';
          saveState();
          renderTrainersSidebar();
          renderTrainerEditor();
        }
      });
    }

    document.getElementById('trainerPartyCount').textContent = `Party: ${tr.party.length} / 6 Pokémon`;
    const listEl = document.getElementById('trainerPartyList');
    listEl.innerHTML = '';

    if (tr.party.length === 0) {
      listEl.innerHTML = `<div class="empty-sim">No Pokémon in ${tr.name}'s team. Click <strong>+ Add Pokémon to Team</strong>!</div>`;
      return;
    }

    tr.party.forEach((mon, idx) => {
      const p = POKEMON_MAP.get(mon.num) || POKEMON_LIST[0];
      const showShiny = globalShiny || mon.shiny;
      const moves = Array.isArray(mon.moves) ? mon.moves : [];
      const row = document.createElement('div');
      row.className = 'trainer-row';
      row.innerHTML = `
        <div>${spriteImgHtml(p, showShiny, true)}</div>
        <div class="enc-info">
          <div class="enc-name">${p.name} <span class="muted">${formatNum(p.num)}</span> ${mon.shiny ? '✨' : ''}</div>
          <div class="enc-meta">${typeBadgesHtml(p.types)} <button class="btn btn-sm btn-secondary btn-swap-tr-mon" style="padding:2px 7px;font-size:0.7rem;">Change</button></div>
          <div class="moves-4-grid">
            ${[0, 1, 2, 3].map(ms => `<button class="move-slot-btn" data-ms="${ms}">${moves[ms] || '+ Move ' + (ms + 1)}</button>`).join('')}
          </div>
        </div>
        <div class="fixed-field">
          <span>Level</span>
          <input type="number" min="1" max="100" value="${mon.level}" class="tr-lv-input" />
        </div>
        <div class="fixed-field">
          <span>Ability</span>
          ${singleAbilitySelectHtml(p, mon.ability, 'tr-ab-select')}
        </div>
        <div class="fixed-field">
          <span>Held Item</span>
          <select class="tr-item-select">
            ${HELD_ITEMS_LIST.map(it => `<option value="${it}" ${mon.heldItem === it ? 'selected' : ''}>${it}</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-sm btn-shiny btn-tr-shiny ${mon.shiny ? 'active' : ''}">✨ Shiny</button>
        <button class="btn-delete-row btn-tr-del">🗑 Delete</button>
      `;

      bindSingleAbilitySelect(row, 'tr-ab-select', mon, renderTrainerEditor);
      row.querySelectorAll('.move-slot-btn').forEach(mb => {
        mb.addEventListener('click', () => {
          openMovePickerForTrainer(tr.id, idx, Number(mb.dataset.ms));
        });
      });

      row.querySelector('.btn-swap-tr-mon').addEventListener('click', () => {
        openPicker({ type: 'trainer-replace', trainerId: tr.id, index: idx }, `Replace ${tr.name}'s Pokémon #${idx + 1}`, 'Pick any of the 1,025 Pokémon');
      });

      row.querySelector('.tr-lv-input').addEventListener('change', (e) => {
        mon.level = Math.max(1, Math.min(100, Number(e.target.value) || 1));
        saveState();
      });

      row.querySelector('.tr-item-select').addEventListener('change', (e) => {
        mon.heldItem = e.target.value;
        saveState();
      });

      row.querySelector('.btn-tr-shiny').addEventListener('click', () => {
        mon.shiny = !mon.shiny;
        saveState();
        renderTrainerEditor();
      });

      row.querySelector('.btn-tr-del').addEventListener('click', () => {
        tr.party.splice(idx, 1);
        saveState();
        renderTrainersSidebar();
        renderTrainerEditor();
      });

      listEl.appendChild(row);
    });
  }

  function initTrainers() {
    document.getElementById('trainerSearchInput').addEventListener('input', renderTrainersSidebar);
    document.getElementById('btnAddMonToTrainer').addEventListener('click', () => {
      const tr = state.trainers.find(t => t.id === selectedTrainerId);
      if (!tr) return;
      if (tr.party.length >= 6) return showToast('Trainer party is full (max 6 Pokémon)!');
      openPicker({ type: 'trainer-add', trainerId: tr.id }, `Add Pokémon to ${tr.name}`, 'Pick any of the 1,025 Pokémon');
    });
    document.getElementById('btnAddCustomTrainer').addEventListener('click', () => {
      const name = prompt('Enter Trainer Name (e.g. Ace Trainer Maya):');
      if (!name || !name.trim()) return;
      const location = prompt('Enter Location (e.g. Route 12):', 'Route 1') || 'Kanto';
      const newT = {
        id: 'trainer-' + Date.now(),
        name: name.trim(),
        title: 'Custom Trainer',
        location: location.trim(),
        category: 'Custom',
        custom: true,
        party: [{ num: 25, level: 25, heldItem: 'None', shiny: false }]
      };
      state.trainers.unshift(newT);
      selectedTrainerId = newT.id;
      saveState();
      renderTrainersSidebar();
      renderTrainerEditor();
      showToast(`Added trainer ${newT.name}`);
    });
  }

  // ==================== POKÉ MARTS ====================
  function renderMartsSidebar() {
    const q = (document.getElementById('martSearchInput').value || '').toLowerCase().trim();
    const listEl = document.getElementById('martsList');
    listEl.innerHTML = '';

    state.marts.forEach(m => {
      if (q && !m.name.toLowerCase().includes(q) && !m.location.toLowerCase().includes(q)) return;
      const btn = document.createElement('button');
      btn.className = `zone-item ${m.id === selectedMartId ? 'active' : ''}`;
      btn.innerHTML = `
        <div>
          <div class="zone-item-name">${m.name}</div>
          <div class="zone-item-sub">${m.location}</div>
        </div>
        <span class="zone-count-pill">${m.items.length}</span>
      `;
      btn.addEventListener('click', () => {
        selectedMartId = m.id;
        renderMartsSidebar();
        renderMartEditor();
      });
      listEl.appendChild(btn);
    });
  }

  function renderMartEditor() {
    const mart = state.marts.find(m => m.id === selectedMartId) || state.marts[0];
    if (!mart) return;
    selectedMartId = mart.id;

    document.getElementById('martEditorHeader').innerHTML = `
      <div>
        <h2>${mart.name}</h2>
        <div class="muted">${mart.location} • Poké Mart Inventory</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="terrain-pill grass">Shop</span>
        ${mart.custom ? `<button id="btnDeleteCustomMart" class="btn-delete-row">Delete Mart</button>` : ''}
      </div>
    `;

    const delBtn = document.getElementById('btnDeleteCustomMart');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (confirm(`Delete mart "${mart.name}"?`)) {
          state.marts = state.marts.filter(m => m.id !== mart.id);
          selectedMartId = state.marts[0]?.id || '';
          saveState();
          renderMartsSidebar();
          renderMartEditor();
        }
      });
    }

    document.getElementById('martItemCount').textContent = `Items for Sale: ${mart.items.length}`;
    const listEl = document.getElementById('martItemsList');
    listEl.innerHTML = '';

    if (mart.items.length === 0) {
      listEl.innerHTML = `<div class="empty-sim">No items in this Poké Mart. Click <strong>+ Add Item to Mart</strong>!</div>`;
      return;
    }

    const itemCatalogMap = new Map((window.FIRERED_ITEMS || []).map(it => [it.id, it]));
    mart.items.forEach((it, idx) => {
      const cat = itemCatalogMap.get(it.id)?.category || 'Custom';
      const row = document.createElement('div');
      row.className = 'mart-row';
      row.innerHTML = `
        <div class="enc-name">${it.name}</div>
        <div class="muted" style="font-size:0.8rem;">${cat}</div>
        <div class="price-input-wrap">
          <span>₽</span>
          <input type="number" min="0" max="999999" step="50" value="${it.price}" class="mart-price-input" />
        </div>
        <button class="btn-delete-row btn-mart-del">🗑 Delete</button>
      `;

      row.querySelector('.mart-price-input').addEventListener('change', (e) => {
        it.price = Math.max(0, Number(e.target.value) || 0);
        saveState();
      });

      row.querySelector('.btn-mart-del').addEventListener('click', () => {
        mart.items.splice(idx, 1);
        saveState();
        renderMartsSidebar();
        renderMartEditor();
      });

      listEl.appendChild(row);
    });
  }

  let itemPickerCallback = null;

  function openItemPicker(onSelect = null) {
    itemPickerCallback = onSelect;
    document.getElementById('itemPickerTitle').textContent = onSelect ? 'Choose Item (All 2,200+ Pokémon Items)' : 'Add Item to Poké Mart';
    document.getElementById('itemSearchInput').value = '';
    document.getElementById('itemCategoryFilter').value = 'all';
    document.getElementById('customItemNameInput').value = '';
    document.getElementById('itemPickerModal').classList.remove('hidden');
    renderItemPickerGrid();
    document.getElementById('itemSearchInput').focus();
  }

  function renderItemPickerGrid() {
    const q = (document.getElementById('itemSearchInput').value || '').toLowerCase().trim();
    const cat = document.getElementById('itemCategoryFilter').value;
    const items = (window.FIRERED_ITEMS || []).filter(it => {
      if (cat !== 'all' && it.category !== cat) return false;
      if (q && !it.name.toLowerCase().includes(q)) return false;
      return true;
    }).slice(0, 120);

    const grid = document.getElementById('itemPickerGrid');
    grid.innerHTML = '';
    items.forEach(it => {
      const btn = document.createElement('button');
      btn.className = 'picker-item';
      btn.innerHTML = `
        <span class="picker-item-num">${it.category}</span>
        <span class="picker-item-name">${it.name}</span>
        <span class="muted" style="font-size:0.75rem;">₽${it.defaultPrice}</span>
      `;
      btn.addEventListener('click', () => {
        if (itemPickerCallback) {
          itemPickerCallback(it);
          itemPickerCallback = null;
        } else {
          const mart = state.marts.find(m => m.id === selectedMartId);
          if (mart) {
            mart.items.push({ id: it.id, name: it.name, price: it.defaultPrice });
            saveState();
            renderMartsSidebar();
            renderMartEditor();
            showToast(`Added ${it.name} to ${mart.name}`);
          }
        }
        document.getElementById('itemPickerModal').classList.add('hidden');
      });
      grid.appendChild(btn);
    });
  }

  function initMarts() {
    document.getElementById('martSearchInput').addEventListener('input', renderMartsSidebar);
    document.getElementById('btnAddItemToMart').addEventListener('click', () => openItemPicker(null));
    document.getElementById('btnCloseItemPicker').addEventListener('click', () => {
      document.getElementById('itemPickerModal').classList.add('hidden');
    });
    document.getElementById('itemPickerModal').addEventListener('click', (e) => {
      if (e.target.id === 'itemPickerModal') document.getElementById('itemPickerModal').classList.add('hidden');
    });
    document.getElementById('itemSearchInput').addEventListener('input', renderItemPickerGrid);
    document.getElementById('itemCategoryFilter').addEventListener('change', renderItemPickerGrid);

    document.getElementById('btnAddCustomItemToMart').addEventListener('click', () => {
      const name = document.getElementById('customItemNameInput').value.trim();
      if (!name) return;
      const mart = state.marts.find(m => m.id === selectedMartId);
      if (mart) {
        mart.items.push({
          id: name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          name,
          price: 1000
        });
        saveState();
        renderMartsSidebar();
        renderMartEditor();
        showToast(`Added custom item ${name} to ${mart.name}`);
      }
      document.getElementById('itemPickerModal').classList.add('hidden');
    });

    document.getElementById('btnAddCustomMart').addEventListener('click', () => {
      const name = prompt('Enter Poké Mart Name (e.g. Sevii Island Mart):');
      if (!name || !name.trim()) return;
      const location = prompt('Enter Location:', 'Sevii Islands') || 'Kanto';
      const newM = {
        id: 'mart-' + Date.now(),
        name: name.trim(),
        location: location.trim(),
        custom: true,
        items: [{ id: 'poke-ball', name: 'Poké Ball', price: 200 }]
      };
      state.marts.unshift(newM);
      selectedMartId = newM.id;
      saveState();
      renderMartsSidebar();
      renderMartEditor();
      showToast(`Added ${newM.name}`);
    });
  }

  // ==================== MOVES & LEARNSETS ====================
  function getAllMovesCatalog() {
    const base = window.FIRERED_MOVES || [];
    const custom = state.customMoves || [];
    return [...custom, ...base];
  }

  function renderMoveMonsSidebar() {
    const q = (document.getElementById('moveMonSearchInput').value || '').toLowerCase().trim();
    const listEl = document.getElementById('moveMonsList');
    listEl.innerHTML = '';

    const learnsets = state.learnsets || {};
    const filtered = POKEMON_LIST.filter(p => {
      if (!q) return Boolean(learnsets[String(p.num)]) || p.num <= 30;
      return p.name.toLowerCase().includes(q) || String(p.num) === q.replace('#', '');
    }).slice(0, 80);

    filtered.forEach(p => {
      const k = monKey(p);
      const count = (learnsets[String(k)] || []).length;
      const btn = document.createElement('button');
      btn.className = `zone-item ${String(k) === String(selectedMoveMonNum) ? 'active' : ''}`;
      btn.innerHTML = `
        <div>
          <div class="zone-item-name">${p.name} <span class="muted">${formatNum(p.num)}</span></div>
          <div class="zone-item-sub">Gen ${p.gen} • ${p.types.join(' / ')}</div>
        </div>
        <span class="zone-count-pill">${count}</span>
      `;
      btn.addEventListener('click', () => {
        selectedMoveMonNum = k;
        renderMoveMonsSidebar();
        renderMoveEditor();
      });
      listEl.appendChild(btn);
    });
  }

  function renderMoveEditor() {
    const p = POKEMON_MAP.get(selectedMoveMonNum) || POKEMON_LIST[3];
    if (!p) return;
    selectedMoveMonNum = p.num;

    document.getElementById('moveEditorHeader').innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        ${spriteImgHtml(p, globalShiny, true)}
        <div>
          <h2>${p.name} <span class="muted">${formatNum(p.num)}</span></h2>
          <div class="types-row" style="justify-content:flex-start;">${typeBadgesHtml(p.types)}</div>
        </div>
      </div>
      <span class="terrain-pill grass">Level-Up Learnset</span>
    `;

    const key = String(p.num);
    if (!state.learnsets) state.learnsets = {};
    const list = (state.learnsets[key] || []).slice().sort((a, b) => a.level - b.level);
    state.learnsets[key] = list;

    document.getElementById('moveLearnsetCount').textContent = `Moves Learned: ${list.length}`;
    const listEl = document.getElementById('moveLearnsetList');
    listEl.innerHTML = '';

    if (list.length === 0) {
      listEl.innerHTML = `<div class="empty-sim">No custom learnset set for ${p.name} yet (uses ROM default). Click <strong>+ Add Move at Level</strong> to customize!</div>`;
      return;
    }

    const catalog = new Map(getAllMovesCatalog().map(m => [m.name.toLowerCase(), m]));
    list.forEach((entry, idx) => {
      const info = catalog.get((entry.move || '').toLowerCase());
      const badge = info
        ? `<span class="type-badge" style="background:${TYPE_COLORS[info.type] || '#64748b'}">${info.type}</span> <span class="muted" style="font-size:0.76rem;">${info.category} • Pow ${info.power || '-'} • Acc ${info.acc || '-'}% ${info.custom ? '• ✨ Custom' : ''}</span>`
        : `<span class="muted" style="font-size:0.76rem;">Custom / ROM Move</span>`;

      const row = document.createElement('div');
      row.className = 'move-row';
      row.innerHTML = `
        <div class="enc-levels">
          <span>Lv</span>
          <input type="number" min="1" max="100" value="${entry.level}" class="mv-lv-input" />
        </div>
        <div class="enc-name">${entry.move}</div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${badge}</div>
        <button class="btn-delete-row btn-mv-del">🗑 Delete</button>
      `;

      row.querySelector('.mv-lv-input').addEventListener('change', (e) => {
        entry.level = Math.max(1, Math.min(100, Number(e.target.value) || 1));
        saveState();
        renderMoveEditor();
      });

      row.querySelector('.btn-mv-del').addEventListener('click', () => {
        state.learnsets[key].splice(idx, 1);
        saveState();
        renderMoveMonsSidebar();
        renderMoveEditor();
      });

      listEl.appendChild(row);
    });
  }

  let movePickerContext = null; // null = learnset, or { trainerId, monIdx, moveSlot }

  function openMovePicker() {
    movePickerContext = null;
    document.getElementById('movePickerTitle').textContent = 'Add Move at Level';
    document.getElementById('moveLevelInput').parentElement.style.display = 'flex';
    document.getElementById('moveSearchInput').value = '';
    document.getElementById('moveTypeFilter').value = 'all';
    document.getElementById('movePickerModal').classList.remove('hidden');
    renderMovePickerGrid();
    document.getElementById('moveSearchInput').focus();
  }

  function openMovePickerForTrainer(trainerId, monIdx, moveSlot) {
    movePickerContext = { trainerId, monIdx, moveSlot };
    document.getElementById('movePickerTitle').textContent = `Set Move Slot #${moveSlot + 1}`;
    document.getElementById('moveLevelInput').parentElement.style.display = 'none';
    document.getElementById('moveSearchInput').value = '';
    document.getElementById('moveTypeFilter').value = 'all';
    document.getElementById('movePickerModal').classList.remove('hidden');
    renderMovePickerGrid();
    document.getElementById('moveSearchInput').focus();
  }

  function renderMovePickerGrid() {
    const q = (document.getElementById('moveSearchInput').value || '').toLowerCase().trim();
    const typeF = document.getElementById('moveTypeFilter').value;
    const moves = getAllMovesCatalog().filter(m => {
      if (typeF !== 'all' && m.type !== typeF) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });

    const grid = document.getElementById('movePickerGrid');
    grid.innerHTML = '';

    // Allow instant add if user typed a move name not in the list
    if (q && !moves.some(m => m.name.toLowerCase() === q)) {
      const rawName = document.getElementById('moveSearchInput').value.trim();
      const customBtn = document.createElement('button');
      customBtn.className = 'picker-item';
      customBtn.style.borderColor = 'var(--gold)';
      customBtn.innerHTML = `
        <span class="picker-item-num">✨ Quick Custom</span>
        <span class="picker-item-name">+ "${rawName}"</span>
        <span class="muted" style="font-size:0.72rem;">Add at chosen level</span>
      `;
      customBtn.addEventListener('click', () => addMoveToSelectedMon(rawName));
      grid.appendChild(customBtn);
    }

    moves.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'picker-item';
      btn.innerHTML = `
        <span class="type-badge" style="background:${TYPE_COLORS[m.type] || '#64748b'}">${m.type}</span>
        <span class="picker-item-name">${m.name} ${m.custom ? '✨' : ''}</span>
        <span class="muted" style="font-size:0.72rem;">${m.category} • Pow ${m.power || '-'}</span>
      `;
      btn.addEventListener('click', () => addMoveToSelectedMon(m.name));
      grid.appendChild(btn);
    });
  }

  function addMoveToSelectedMon(moveName) {
    if (movePickerContext) {
      const tr = state.trainers.find(t => t.id === movePickerContext.trainerId);
      if (tr && tr.party[movePickerContext.monIdx]) {
        const mon = tr.party[movePickerContext.monIdx];
        if (!Array.isArray(mon.moves)) mon.moves = [];
        mon.moves[movePickerContext.moveSlot] = moveName;
        saveState();
        renderTrainerEditor();
        renderWorldMapInspector();
        showToast(`Set move #${movePickerContext.moveSlot + 1} to ${moveName}`);
      }
      movePickerContext = null;
      document.getElementById('movePickerModal').classList.add('hidden');
      return;
    }
    const lv = Math.max(1, Math.min(100, Number(document.getElementById('moveLevelInput').value) || 1));
    const key = String(selectedMoveMonNum);
    if (!state.learnsets[key]) state.learnsets[key] = [];
    state.learnsets[key].push({ level: lv, move: moveName });
    saveState();
    renderMoveMonsSidebar();
    renderMoveEditor();
    document.getElementById('movePickerModal').classList.add('hidden');
    const p = POKEMON_MAP.get(selectedMoveMonNum);
    showToast(`${p ? p.name : 'Pokémon'} learns ${moveName} at Lv. ${lv}`);
  }

  function initMoves() {
    document.getElementById('moveMonSearchInput').addEventListener('input', renderMoveMonsSidebar);
    document.getElementById('btnAddMoveToMon').addEventListener('click', openMovePicker);
    document.getElementById('btnCloseMovePicker').addEventListener('click', () => {
      document.getElementById('movePickerModal').classList.add('hidden');
    });
    document.getElementById('movePickerModal').addEventListener('click', (e) => {
      if (e.target.id === 'movePickerModal') document.getElementById('movePickerModal').classList.add('hidden');
    });
    document.getElementById('moveSearchInput').addEventListener('input', renderMovePickerGrid);
    document.getElementById('moveTypeFilter').addEventListener('change', renderMovePickerGrid);

    document.getElementById('btnOpenCustomMove').addEventListener('click', () => {
      document.getElementById('customMoveModal').classList.remove('hidden');
    });
    document.getElementById('btnCloseCustomMove').addEventListener('click', () => {
      document.getElementById('customMoveModal').classList.add('hidden');
    });
    document.getElementById('btnSaveCustomMove').addEventListener('click', () => {
      const name = document.getElementById('cmName').value.trim();
      if (!name) return alert('Enter a move name (e.g. Plasma Fist).');
      const newMove = {
        name,
        type: document.getElementById('cmType').value || 'Electric',
        category: document.getElementById('cmCategory').value || 'Physical',
        power: Math.max(0, Number(document.getElementById('cmPower').value) || 0),
        acc: Math.max(1, Math.min(100, Number(document.getElementById('cmAcc').value) || 100)),
        pp: Math.max(1, Math.min(40, Number(document.getElementById('cmPp').value) || 15)),
        custom: true
      };
      if (!Array.isArray(state.customMoves)) state.customMoves = [];
      state.customMoves.unshift(newMove);
      saveState({ customMoves: state.customMoves }, `created custom move ${name}`);
      document.getElementById('cmName').value = '';
      document.getElementById('customMoveModal').classList.add('hidden');
      showToast(`Created custom move: ${name}`);
    });
  }

  // ==================== WILD ABILITY MODAL ====================
  let editingAbilityEnc = null;
  let editingAbilityMon = null;

  function openAbilityModal(enc, p) {
    editingAbilityEnc = enc;
    editingAbilityMon = p;
    ensureEncounterAbilityWeights(enc, p);
    document.getElementById('abilityModalTitle').textContent = `${p.name} — Wild Abilities`;
    document.getElementById('abilityModalSubtitle').textContent = 'Set % probability for each ability in wild grass';
    renderAbilityModalBody();
    document.getElementById('abilityModal').classList.remove('hidden');
  }

  function renderAbilityModalBody() {
    if (!editingAbilityEnc) return;
    const body = document.getElementById('abilityModalBody');
    body.innerHTML = '';
    const weights = editingAbilityEnc.abilityWeights || [];
    const total = weights.reduce((a, w) => a + (Number(w.percent) || 0), 0);

    const summary = document.createElement('div');
    summary.className = 'muted';
    summary.style.fontSize = '0.8rem';
    summary.innerHTML = `Total: <strong style="color:${total === 100 ? 'var(--green)' : 'var(--gold)'}">${total}%</strong>`;
    body.appendChild(summary);

    weights.forEach((w, idx) => {
      const row = document.createElement('div');
      row.className = 'collab-box';
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.justifyContent = 'space-between';
      row.style.gap = '10px';
      row.innerHTML = `
        <input type="text" value="${w.ability}" class="ab-name-in" style="flex:1;background:var(--bg);border:1px solid var(--border);color:var(--text);padding:5px 8px;border-radius:6px;" />
        <div style="display:flex;align-items:center;gap:4px;">
          <input type="number" min="0" max="100" value="${w.percent}" class="ab-pct-in" style="width:64px;background:var(--bg);border:1px solid var(--border);color:var(--text);padding:5px;border-radius:6px;text-align:center;" />
          <span>%</span>
        </div>
        ${weights.length > 1 ? `<button class="icon-btn ab-del-btn">✕</button>` : ''}
      `;
      row.querySelector('.ab-name-in').addEventListener('change', (e) => {
        w.ability = e.target.value.trim() || 'Ability';
        saveState();
      });
      row.querySelector('.ab-pct-in').addEventListener('change', (e) => {
        w.percent = Math.max(0, Math.min(100, Number(e.target.value) || 0));
        saveState();
        renderAbilityModalBody();
      });
      const del = row.querySelector('.ab-del-btn');
      if (del) {
        del.addEventListener('click', () => {
          weights.splice(idx, 1);
          saveState();
          renderAbilityModalBody();
        });
      }
      body.appendChild(row);
    });
  }

  function initAbilityModal() {
    document.getElementById('btnCloseAbilityModal').addEventListener('click', () => {
      document.getElementById('abilityModal').classList.add('hidden');
      renderZoneEditor();
    });
    document.getElementById('btnSaveAbilityModal').addEventListener('click', () => {
      document.getElementById('abilityModal').classList.add('hidden');
      renderZoneEditor();
    });
    document.getElementById('btnAddCustomAbilityRow').addEventListener('click', () => {
      if (!editingAbilityEnc) return;
      openAbilityPicker((pickedAbility) => {
        editingAbilityEnc.abilityWeights.push({ ability: pickedAbility, percent: 20 });
        saveState();
        renderAbilityModalBody();
      });
    });
  }

  // ==================== MEGAS & KEY STONE ====================
  function renderMegas() {
    const sel = document.getElementById('keyStoneSourceSelect');
    if (sel) sel.value = state.keyStoneSource || 'lavender-gramps';

    const q = (document.getElementById('megaSearchInput')?.value || '').toLowerCase().trim();
    const filter = document.getElementById('megaStatusFilter')?.value || 'all';
    const enabledSet = new Set(state.enabledMegas || []);
    const allMegas = window.FIRERED_MEGAS || [];

    const filtered = allMegas.filter(m => {
      if (filter === 'enabled' && !enabledSet.has(m.id)) return false;
      if (q && !m.name.toLowerCase().includes(q) && !(m.requiredItem || '').toLowerCase().includes(q)) return false;
      return true;
    });

    const countEl = document.getElementById('megaCountLabel');
    if (countEl) countEl.textContent = `Showing ${filtered.length} of ${allMegas.length} Mega/Primal Forms`;

    const grid = document.getElementById('megasGrid');
    if (!grid) return;
    grid.innerHTML = '';

    filtered.forEach(m => {
      const isEnabled = enabledSet.has(m.id);
      const card = document.createElement('div');
      card.className = 'dex-card';
      card.style.borderColor = isEnabled ? 'rgba(168, 85, 247, 0.55)' : 'var(--border)';
      card.innerHTML = `
        <span class="dex-card-num">${formatNum(m.num)} • ${isEnabled ? '✓ Enabled' : 'Disabled'}</span>
        ${spriteImgHtml(m, globalShiny, false)}
        <div class="dex-card-name">${m.name}</div>
        <div class="types-row">${typeBadgesHtml(m.types)}</div>
        <div class="muted" style="font-size:0.74rem;">Ability: <strong>${m.ability}</strong></div>
        <div class="muted" style="font-size:0.74rem;color:#fbbf24;">Stone: ${m.requiredItem}</div>
        <div class="dex-card-actions">
          <button class="btn btn-sm ${isEnabled ? 'btn-primary' : 'btn-secondary'} btn-toggle-mega">${isEnabled ? 'Enabled' : 'Enable'}</button>
        </div>
      `;
      card.querySelector('.btn-toggle-mega').addEventListener('click', () => {
        if (enabledSet.has(m.id)) {
          state.enabledMegas = (state.enabledMegas || []).filter(x => x !== m.id);
        } else {
          state.enabledMegas = [...(state.enabledMegas || []), m.id];
        }
        saveState();
        renderMegas();
      });
      grid.appendChild(card);
    });
  }

  function initMegas() {
    document.getElementById('keyStoneSourceSelect')?.addEventListener('change', (e) => {
      state.keyStoneSource = e.target.value;
      saveState();
      showToast('Updated Key Stone source');
    });
    document.getElementById('megaSearchInput')?.addEventListener('input', renderMegas);
    document.getElementById('megaStatusFilter')?.addEventListener('change', renderMegas);
  }

  // ==================== INTERACTIVE WORLD MAP (POLYGON-STYLE: LOCATIONS, ITEMS, TRAINERS & NPCS) ====================
  let mapMode = 'select'; // 'select' | 'place-trainer' | 'place-item'
  let mapPan = { x: 0, y: 0, scale: 0.72 };
  let selectedMapPin = null; // { kind, id }

  const STATIC_WORLD_PINS = [
    // Pokémon Centers
    { id: 'pc-viridian', kind: 'pokecenter', icon: '🏥', name: 'Viridian Pokémon Center', location: 'Viridian City', x: 14.5, y: 50, desc: 'Heal party & access PC' },
    { id: 'pc-pewter', kind: 'pokecenter', icon: '🏥', name: 'Pewter Pokémon Center', location: 'Pewter City', x: 13.5, y: 20, desc: 'Heal party & access PC' },
    { id: 'pc-cerulean', kind: 'pokecenter', icon: '🏥', name: 'Cerulean Pokémon Center', location: 'Cerulean City', x: 56.5, y: 15, desc: 'Heal party & access PC' },
    { id: 'pc-vermilion', kind: 'pokecenter', icon: '🏥', name: 'Vermilion Pokémon Center', location: 'Vermilion City', x: 56, y: 52, desc: 'Heal party & access PC' },
    { id: 'pc-celadon', kind: 'pokecenter', icon: '🏥', name: 'Celadon Pokémon Center', location: 'Celadon City', x: 44, y: 34, desc: 'Heal party & access PC' },
    { id: 'pc-fuchsia', kind: 'pokecenter', icon: '🏥', name: 'Fuchsia Pokémon Center', location: 'Fuchsia City', x: 42, y: 80, desc: 'Heal party & access PC' },
    { id: 'pc-cinnabar', kind: 'pokecenter', icon: '🏥', name: 'Cinnabar Pokémon Center', location: 'Cinnabar Island', x: 14, y: 96, desc: 'Heal party & access PC' },
    // Gyms
    { id: 'gym-pewter', kind: 'gym', icon: '🏟️', name: 'Pewter City Gym (Rock)', location: 'Pewter City', x: 13, y: 18, desc: 'Boulder Badge' },
    { id: 'gym-cerulean', kind: 'gym', icon: '🏟️', name: 'Cerulean City Gym (Water)', location: 'Cerulean City', x: 58.5, y: 16, desc: 'Cascade Badge' },
    { id: 'gym-vermilion', kind: 'gym', icon: '🏟️', name: 'Vermilion City Gym (Electric)', location: 'Vermilion City', x: 56, y: 55, desc: 'Thunder Badge' },
    { id: 'gym-celadon', kind: 'gym', icon: '🏟️', name: 'Celadon City Gym (Grass)', location: 'Celadon City', x: 40, y: 37, desc: 'Rainbow Badge' },
    { id: 'gym-fuchsia', kind: 'gym', icon: '🏟️', name: 'Fuchsia City Gym (Poison)', location: 'Fuchsia City', x: 40, y: 81, desc: 'Soul Badge' },
    { id: 'gym-saffron', kind: 'gym', icon: '🏟️', name: 'Saffron City Gym (Psychic)', location: 'Saffron City', x: 59, y: 34, desc: 'Marsh Badge' },
    { id: 'gym-cinnabar', kind: 'gym', icon: '🏟️', name: 'Cinnabar Island Gym (Fire)', location: 'Cinnabar Island', x: 15, y: 95, desc: 'Volcano Badge' },
    { id: 'gym-viridian', kind: 'gym', icon: '🏟️', name: 'Viridian City Gym (Ground)', location: 'Viridian City', x: 16, y: 47, desc: 'Earth Badge' },
    // Misc Locations
    { id: 'misc-mtmoon', kind: 'misc', icon: '📍', name: 'Mt. Moon Entrance', location: 'Route 3 / 4', x: 31, y: 16, desc: 'Fossils & Moon Stones' },
    { id: 'misc-silph', kind: 'misc', icon: '📍', name: 'Silph Co. HQ', location: 'Saffron City', x: 57, y: 36, desc: 'Team Rocket Takeover / Master Ball' },
    { id: 'misc-safari', kind: 'misc', icon: '📍', name: 'Safari Zone', location: 'Fuchsia City', x: 42, y: 75, desc: 'Pseudo-Legendaries & Rare Spawns' },
    { id: 'misc-tower', kind: 'misc', icon: '📍', name: 'Pokémon Tower', location: 'Lavender Town', x: 78, y: 33, desc: 'Rescued Gramps (Mr. Fuji) & Ghosts' },
    { id: 'misc-powerplant', kind: 'misc', icon: '📍', name: 'Power Plant', location: 'Route 10', x: 77, y: 22, desc: 'Zapdos & Electric Spawns' },
    { id: 'misc-ceruleancave', kind: 'misc', icon: '📍', name: 'Cerulean Cave', location: 'Cerulean City', x: 54, y: 12, desc: 'Mewtwo & Post-Game Dungeon' },
    { id: 'misc-seafoam', kind: 'misc', icon: '📍', name: 'Seafoam Islands', location: 'Route 20', x: 28, y: 95, desc: 'Articuno & Ice Spawns' },
    // NPCs
    { id: 'npc-oak', kind: 'npc', icon: '💬', name: 'Professor Oak', location: "Pallet Town (Oak's Lab)", x: 15, y: 66, desc: 'Gives Starter Pokémon & Pokédex' },
    { id: 'npc-gramps', kind: 'npc', icon: '💬', name: 'Rescued Gramps (Mr. Fuji)', location: 'Lavender Town', x: 77, y: 35, desc: 'Gives Key Stone (Mega Ring) after rescue' },
    { id: 'npc-bill', kind: 'npc', icon: '💬', name: 'Bill (Sea Cottage)', location: 'Route 25', x: 69, y: 4, desc: 'S.S. Anne Ticket & Eevee Fan' },
    { id: 'npc-movedeleter', kind: 'npc', icon: '💬', name: 'Move Deleter & Reminder', location: 'Fuchsia City', x: 43, y: 80, desc: 'Relearn & delete moves' },
    // TMs & HMs
    { id: 'tm-hm01', kind: 'tm', icon: '💿', name: 'HM01 (Cut)', location: 'S.S. Anne Captain', x: 57.5, y: 59, desc: 'Cut trees' },
    { id: 'tm-hm02', kind: 'tm', icon: '💿', name: 'HM02 (Fly)', location: 'Route 16 House', x: 30, y: 34, desc: 'Fast travel' },
    { id: 'tm-hm03', kind: 'tm', icon: '💿', name: 'HM03 (Surf)', location: 'Safari Zone Secret House', x: 41, y: 75, desc: 'Surf on water' },
    { id: 'tm-tm26', kind: 'tm', icon: '💿', name: 'TM26 (Earthquake)', location: 'Silph Co. / Viridian Gym', x: 56, y: 37, desc: '100 Power Ground TM' }
  ];

  function getActiveWmapFilters() {
    const set = new Set();
    document.querySelectorAll('.wmap-cat-chk:checked').forEach(c => set.add(c.value));
    return set;
  }

  function applyWorldMapTransform() {
    const surf = document.getElementById('worldMapSurface');
    if (surf) {
      surf.style.transform = `translate(${mapPan.x}px, ${mapPan.y}px) scale(${mapPan.scale})`;
    }
    const zBtn = document.getElementById('btnMapZoomReset');
    if (zBtn) zBtn.textContent = `${Math.round(mapPan.scale * 100)}%`;
  }

  function renderWorldMap() {
    const surf = document.getElementById('worldMapSurface');
    if (!surf) return;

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

    const filters = getActiveWmapFilters();
    const q = (document.getElementById('wmapSearchInput')?.value || '').toLowerCase().trim();
    const matchesQ = (name, loc) => !q || (name || '').toLowerCase().includes(q) || (loc || '').toLowerCase().includes(q);

    // 1. Static Locations, NPCs, TMs
    STATIC_WORLD_PINS.forEach(sp => {
      if (!filters.has(sp.kind) || !matchesQ(sp.name, sp.location)) return;
      const pin = document.createElement('button');
      const isAct = selectedMapPin?.kind === sp.kind && selectedMapPin.id === sp.id;
      pin.className = `wmap-pin ${sp.kind} ${isAct ? 'active' : ''}`;
      pin.style.left = `${sp.x}%`;
      pin.style.top = `${sp.y}%`;
      pin.title = `${sp.name} (${sp.location})`;
      pin.textContent = sp.icon;
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedMapPin = { kind: sp.kind, id: sp.id };
        renderWorldMap();
        renderWorldMapInspector();
      });
      surf.appendChild(pin);
    });

    // 2. Poké Marts
    if (filters.has('mart')) {
      (state.marts || []).forEach((m, i) => {
        if (!matchesQ(m.name, m.location)) return;
        const coords = [
          [16.5, 49], [15.5, 19], [57.5, 16.5], [58, 54], [77, 36],
          [40, 33], [40, 79], [58.5, 36], [15.5, 96], [3, 10], [41, 33]
        ][i % 11];
        const pin = document.createElement('button');
        const isAct = selectedMapPin?.kind === 'mart' && selectedMapPin.id === m.id;
        pin.className = `wmap-pin mart ${isAct ? 'active' : ''}`;
        pin.style.left = `${m.x ?? coords[0]}%`;
        pin.style.top = `${m.y ?? coords[1]}%`;
        pin.title = `${m.name} (${m.items.length} items)`;
        pin.textContent = '🛒';
        pin.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedMapPin = { kind: 'mart', id: m.id };
          selectedMartId = m.id;
          renderWorldMap();
          renderWorldMapInspector();
        });
        surf.appendChild(pin);
      });
    }

    // 3. Trainers & Gym Leaders
    (state.trainers || []).forEach(t => {
      const isBoss = t.category === 'Gym Leaders' || t.category === 'Elite Four';
      const catKey = isBoss ? 'gymleader' : 'trainer';
      if (!filters.has(catKey) || !matchesQ(t.name, t.location)) return;
      const pin = document.createElement('button');
      const isAct = selectedMapPin?.kind === 'trainer' && selectedMapPin.id === t.id;
      pin.className = `wmap-pin ${catKey} ${isAct ? 'active' : ''}`;
      pin.style.left = `${t.x ?? 50}%`;
      pin.style.top = `${t.y ?? 50}%`;
      pin.title = `${t.name} (${t.location})`;
      pin.textContent = isBoss ? '🏆' : '⚔️';
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedMapPin = { kind: 'trainer', id: t.id };
        selectedTrainerId = t.id;
        renderWorldMap();
        renderWorldMapInspector();
      });
      surf.appendChild(pin);
    });

    // 4. Overworld Items / TMs
    (state.mapItems || []).forEach(it => {
      const isTm = (it.itemName || '').startsWith('TM') || (it.itemName || '').startsWith('HM');
      const catKey = isTm ? 'tm' : 'item';
      if (!filters.has(catKey) || !matchesQ(it.itemName, it.location)) return;
      const pin = document.createElement('button');
      const isAct = selectedMapPin?.kind === 'item' && selectedMapPin.id === it.id;
      pin.className = `wmap-pin ${catKey} ${isAct ? 'active' : ''}`;
      pin.style.left = `${it.x ?? 50}%`;
      pin.style.top = `${it.y ?? 50}%`;
      pin.title = `${it.itemName} (${it.location})`;
      pin.textContent = isTm ? '💿' : '🎁';
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedMapPin = { kind: 'item', id: it.id };
        renderWorldMap();
        renderWorldMapInspector();
      });
      surf.appendChild(pin);
    });

    applyWorldMapTransform();
  }

  function renderWorldMapInspector() {
    const el = document.getElementById('worldMapInspector');
    if (!el) return;

    if (!selectedMapPin) {
      el.innerHTML = `<div class="empty-sim">Click any <strong>⚔️ Trainer</strong> or <strong>🎁 Item</strong> pin on the Kanto map, or choose <strong>+ Place Trainer</strong> / <strong>+ Place Item</strong> above!</div>`;
      return;
    }

    if (selectedMapPin.kind === 'trainer') {
      const tr = state.trainers.find(t => t.id === selectedMapPin.id);
      if (!tr) {
        selectedMapPin = null;
        return renderWorldMapInspector();
      }
      el.innerHTML = `
        <div class="zone-editor-header">
          <div>
            <h2>⚔️ ${tr.name}</h2>
            <div class="muted">${tr.location} • ${tr.category || 'Trainer'}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button id="btnMapAddTrainerMon" class="btn btn-sm btn-primary">+ Add Pokémon</button>
            ${tr.custom ? `<button id="btnMapDelTrainer" class="btn-delete-row">Delete</button>` : ''}
          </div>
        </div>
        <div id="mapTrainerPartyList" class="encounters-list"></div>
      `;

      document.getElementById('btnMapAddTrainerMon').addEventListener('click', () => {
        if (tr.party.length >= 6) return showToast('Party full (max 6)');
        openPicker({ type: 'trainer-add', trainerId: tr.id }, `Add Pokémon to ${tr.name}`, 'Pick any Pokémon');
      });
      document.getElementById('btnMapDelTrainer')?.addEventListener('click', () => {
        state.trainers = state.trainers.filter(t => t.id !== tr.id);
        selectedMapPin = null;
        saveState();
        renderWorldMap();
        renderWorldMapInspector();
        renderTrainersSidebar();
      });

      const list = document.getElementById('mapTrainerPartyList');
      tr.party.forEach((mon, idx) => {
        const p = POKEMON_MAP.get(mon.num) || POKEMON_LIST[0];
        const moves = Array.isArray(mon.moves) ? mon.moves : [];
        const card = document.createElement('div');
        card.className = 'collab-box';
        card.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              ${spriteImgHtml(p, globalShiny || mon.shiny, true)}
              <div>
                <div class="enc-name">${p.name} <span class="muted">Lv.${mon.level}</span></div>
                <div class="types-row" style="justify-content:flex-start;">${typeBadgesHtml(p.types)}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-secondary btn-m-swap">Swap</button>
              <button class="btn-delete-row btn-m-del">Remove</button>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:72px 1fr 1fr;gap:8px;margin-top:8px;">
            <div class="fixed-field">
              <span>Level</span>
              <input type="number" min="1" max="100" value="${mon.level}" class="m-lv" />
            </div>
            <div class="fixed-field">
              <span>Ability</span>
              ${singleAbilitySelectHtml(p, mon.ability, 'm-ab')}
            </div>
            <div class="fixed-field">
              <span>Held Item</span>
              <select class="m-item">
                ${HELD_ITEMS_LIST.map(it => `<option value="${it}" ${mon.heldItem === it ? 'selected' : ''}>${it}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="moves-4-grid">
            ${[0, 1, 2, 3].map(ms => `<button class="move-slot-btn" data-ms="${ms}">${moves[ms] || '+ Move ' + (ms + 1)}</button>`).join('')}
          </div>
        `;
        bindSingleAbilitySelect(card, 'm-ab', mon, renderWorldMapInspector);
        card.querySelector('.m-item').addEventListener('change', (e) => {
          mon.heldItem = e.target.value;
          saveState();
          renderTrainerEditor();
        });
        card.querySelector('.m-lv').addEventListener('change', (e) => {
          mon.level = Math.max(1, Math.min(100, Number(e.target.value) || 1));
          saveState();
          renderTrainerEditor();
        });
        card.querySelector('.btn-m-swap').addEventListener('click', () => {
          openPicker({ type: 'trainer-replace', trainerId: tr.id, index: idx }, `Replace ${tr.name}'s #${idx + 1}`, 'Pick any Pokémon');
        });
        card.querySelector('.btn-m-del').addEventListener('click', () => {
          tr.party.splice(idx, 1);
          saveState();
          renderWorldMapInspector();
          renderTrainersSidebar();
          renderTrainerEditor();
        });
        card.querySelectorAll('.move-slot-btn').forEach(mb => {
          mb.addEventListener('click', () => openMovePickerForTrainer(tr.id, idx, Number(mb.dataset.ms)));
        });
        list.appendChild(card);
      });
      return;
    }

    if (selectedMapPin.kind === 'item') {
      const it = (state.mapItems || []).find(x => x.id === selectedMapPin.id);
      if (!it) {
        selectedMapPin = null;
        return renderWorldMapInspector();
      }

      el.innerHTML = `
        <div class="zone-editor-header">
          <div>
            <h2>🎁 ${it.itemName}</h2>
            <div class="muted">${it.location} • Overworld Pickup</div>
          </div>
          <button id="btnDelMapItem" class="btn-delete-row">🗑 Delete Item</button>
        </div>
        <div class="collab-body">
          <div class="form-group">
            <label>Selected Item (All 2,200+ Pokémon Items, TMs, HMs &amp; Mega Stones)</label>
            <div style="display:flex;gap:8px;align-items:center;">
              <input id="mapItemNameReadonly" type="text" readonly value="${it.itemName}" style="flex:1;" />
              <button id="btnChangeMapItem" class="btn btn-sm btn-primary" style="white-space:nowrap;">🔍 Change Item</button>
            </div>
          </div>
          <div class="form-group">
            <label>Location Label</label>
            <input id="mapItemLocInput" type="text" value="${it.location}" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="form-group">
              <label>Quantity</label>
              <input id="mapItemQtyInput" type="number" min="1" max="99" value="${it.qty || 1}" />
            </div>
            <div class="form-group" style="display:flex;align-items:center;padding-top:22px;">
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;margin:0;">
                <input id="mapItemHiddenCheck" type="checkbox" ${it.hidden ? 'checked' : ''} /> Hidden Item (Itemfinder)
              </label>
            </div>
          </div>
        </div>
      `;

      document.getElementById('btnChangeMapItem').addEventListener('click', () => {
        openItemPicker((picked) => {
          it.itemName = picked.name;
          saveState();
          renderWorldMap();
          renderWorldMapInspector();
          showToast(`Changed item to ${picked.name}`);
        });
      });
      document.getElementById('mapItemLocInput').addEventListener('change', (e) => {
        it.location = e.target.value.trim() || 'Kanto';
        saveState();
        renderWorldMap();
      });
      document.getElementById('mapItemQtyInput').addEventListener('change', (e) => {
        it.qty = Math.max(1, Number(e.target.value) || 1);
        saveState();
      });
      document.getElementById('mapItemHiddenCheck').addEventListener('change', (e) => {
        it.hidden = e.target.checked;
        saveState();
      });
      document.getElementById('btnDelMapItem').addEventListener('click', () => {
        state.mapItems = state.mapItems.filter(x => x.id !== it.id);
        selectedMapPin = null;
        saveState();
        renderWorldMap();
        renderWorldMapInspector();
      });
      return;
    }

    if (selectedMapPin.kind === 'mart') {
      const m = (state.marts || []).find(x => x.id === selectedMapPin.id);
      if (!m) return;
      el.innerHTML = `
        <div class="zone-editor-header">
          <div>
            <h2>🛒 ${m.name}</h2>
            <div class="muted">${m.location} • ${m.items.length} items for sale</div>
          </div>
          <button id="btnMapOpenMart" class="btn btn-sm btn-primary">Edit Mart Inventory →</button>
        </div>
        <div class="collab-body">
          ${m.items.map(it => `<div class="collab-box" style="display:flex;justify-content:space-between;"><span>${it.name}</span><strong style="color:var(--gold);">₽${it.price}</strong></div>`).join('')}
        </div>
      `;
      document.getElementById('btnMapOpenMart').addEventListener('click', () => {
        selectedMartId = m.id;
        renderMartsSidebar();
        renderMartEditor();
        document.querySelector('.tab-btn[data-tab="marts"]').click();
      });
      return;
    }

    const sp = STATIC_WORLD_PINS.find(x => x.id === selectedMapPin.id);
    if (sp) {
      el.innerHTML = `
        <div class="zone-editor-header">
          <div>
            <h2>${sp.icon} ${sp.name}</h2>
            <div class="muted">${sp.location}</div>
          </div>
        </div>
        <div class="collab-box">${sp.desc}</div>
      `;
    }
  }

  function initWorldMap() {
    document.getElementById('wmapSearchInput')?.addEventListener('input', renderWorldMap);
    document.querySelectorAll('.wmap-cat-chk').forEach(chk => {
      chk.addEventListener('change', renderWorldMap);
    });
    document.getElementById('btnWmapShowAll')?.addEventListener('click', () => {
      document.querySelectorAll('.wmap-cat-chk').forEach(c => { c.checked = true; });
      renderWorldMap();
    });
    document.getElementById('btnWmapHideAll')?.addEventListener('click', () => {
      document.querySelectorAll('.wmap-cat-chk').forEach(c => { c.checked = false; });
      renderWorldMap();
    });

    const vp = document.getElementById('worldMapViewport');
    const surf = document.getElementById('worldMapSurface');
    if (!vp || !surf) return;

    const setMode = (m) => {
      mapMode = m;
      document.getElementById('btnMapModeSelect').classList.toggle('active', m === 'select');
      document.getElementById('btnMapModeTrainer').classList.toggle('active', m === 'place-trainer');
      document.getElementById('btnMapModeItem').classList.toggle('active', m === 'place-item');
      vp.classList.toggle('place-mode', m !== 'select');
    };
    document.getElementById('btnMapModeSelect').addEventListener('click', () => setMode('select'));
    document.getElementById('btnMapModeTrainer').addEventListener('click', () => setMode('place-trainer'));
    document.getElementById('btnMapModeItem').addEventListener('click', () => setMode('place-item'));

    document.getElementById('btnMapZoomIn').addEventListener('click', () => {
      mapPan.scale = Math.min(2.2, Number((mapPan.scale + 0.15).toFixed(2)));
      applyWorldMapTransform();
    });
    document.getElementById('btnMapZoomOut').addEventListener('click', () => {
      mapPan.scale = Math.max(0.55, Number((mapPan.scale - 0.15).toFixed(2)));
      applyWorldMapTransform();
    });
    document.getElementById('btnMapZoomReset').addEventListener('click', () => {
      mapPan = { x: 0, y: 0, scale: 0.72 };
      applyWorldMapTransform();
    });

    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0;

    vp.addEventListener('mousedown', (e) => {
      dragging = true;
      moved = false;
      startX = e.clientX - mapPan.x;
      startY = e.clientY - mapPan.y;
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      moved = true;
      mapPan.x = e.clientX - startX;
      mapPan.y = e.clientY - startY;
      applyWorldMapTransform();
    });
    window.addEventListener('mouseup', () => { dragging = false; });

    vp.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      mapPan.scale = Math.max(0.55, Math.min(2.2, Number((mapPan.scale + delta).toFixed(2))));
      applyWorldMapTransform();
    }, { passive: false });

    surf.addEventListener('click', (e) => {
      if (moved || mapMode === 'select') return;
      const rect = surf.getBoundingClientRect();
      const xPct = Math.max(2, Math.min(98, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1))));
      const yPct = Math.max(2, Math.min(98, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1))));

      if (mapMode === 'place-trainer') {
        const name = prompt('Trainer Name (e.g. Ace Trainer Leo):', 'Ace Trainer');
        if (!name || !name.trim()) return;
        const newT = {
          id: 'trainer-' + Date.now(),
          name: name.trim(),
          title: 'Map Trainer',
          location: 'Kanto Route',
          category: 'Custom',
          x: xPct,
          y: yPct,
          custom: true,
          party: [{ num: 25, level: 25, heldItem: 'None', shiny: false, moves: ['Thunderbolt', 'Quick Attack'] }]
        };
        state.trainers.unshift(newT);
        selectedMapPin = { kind: 'trainer', id: newT.id };
        setMode('select');
        saveState();
        renderWorldMap();
        renderWorldMapInspector();
        renderTrainersSidebar();
      } else if (mapMode === 'place-item') {
        const newIt = {
          id: 'item-' + Date.now(),
          itemName: 'Rare Candy',
          location: 'Kanto Route',
          x: xPct,
          y: yPct,
          qty: 1,
          hidden: false
        };
        if (!Array.isArray(state.mapItems)) state.mapItems = [];
        state.mapItems.push(newIt);
        selectedMapPin = { kind: 'item', id: newIt.id };
        setMode('select');
        saveState();
        renderWorldMap();
        renderWorldMapInspector();
      }
    });
  }

  // ==================== COLLABORATION & LIVE SYNC ====================
  function renderCollabMeta(data) {
    if (!data) return;
    const users = data.collaborators || [];
    const badge = document.getElementById('collabOnlineBadge');
    if (badge) badge.textContent = Math.max(1, users.length);

    const lanInput = document.getElementById('collabLanUrl');
    if (lanInput && data.lanUrl) lanInput.value = data.lanUrl;

    const usersEl = document.getElementById('collabUsersList');
    if (usersEl) {
      usersEl.innerHTML = users.length
        ? users.map(u => `<span class="collab-pill">${u.name} (${u.section})</span>`).join('')
        : `<span class="collab-pill">${collabName} (you)</span>`;
    }

    const actEl = document.getElementById('collabActivityList');
    if (actEl) {
      const acts = data.activity || [];
      actEl.innerHTML = acts.length
        ? acts.slice().reverse().map(a => `<div>• ${a}</div>`).join('')
        : '<div>No recent edits yet.</div>';
    }
  }

  async function pollCollabState(isInit = false) {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      renderCollabMeta(data);

      if (data.cloudEnabled === false) {
        const el = document.getElementById('syncStatusText');
        if (el) el.textContent = 'Local save only (connect Redis on Vercel for cloud sync)';
        return;
      }

      if (isInit && !data.state) {
        // Seed shared project with our initial state
        await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user: collabName, section: activeTabName, init: true, patch: state, note: 'initialized project' })
        });
        return;
      }

      if (data.state && data.version > localSyncVersion) {
        const activeTag = document.activeElement?.tagName;
        const isEditingInput = activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA';
        if (isInit || !isEditingInput) {
          state = normalizeAndHydrateState(data.state);
          localSyncVersion = data.version;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          renderAll();
          const el = document.getElementById('syncStatusText');
          if (el) el.textContent = `Synced from ${data.updatedBy || 'team'} (v${localSyncVersion})`;
        }
      }
    } catch (_) {}
  }

  function initCollab() {
    const nameInput = document.getElementById('collabNameInput');
    if (nameInput) {
      nameInput.value = collabName;
      nameInput.addEventListener('change', (e) => {
        collabName = e.target.value.trim() || 'Guest';
        localStorage.setItem(COLLAB_NAME_KEY, collabName);
        fetch('/api/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: collabName, section: activeTabName })
        }).catch(() => {});
      });
    }

    document.getElementById('btnOpenCollab').addEventListener('click', () => {
      document.getElementById('collabModal').classList.remove('hidden');
      pollCollabState(false);
    });
    document.getElementById('btnCloseCollab').addEventListener('click', () => {
      document.getElementById('collabModal').classList.add('hidden');
    });
    document.getElementById('collabModal').addEventListener('click', (e) => {
      if (e.target.id === 'collabModal') document.getElementById('collabModal').classList.add('hidden');
    });

    document.getElementById('btnCopyLanUrl').addEventListener('click', () => {
      const val = document.getElementById('collabLanUrl').value;
      navigator.clipboard?.writeText(val);
      showToast('Copied link: ' + val);
    });

    document.getElementById('mergeJsonInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const patch = {};
          const mergedParts = [];
          if (document.getElementById('mergeStarters').checked && Array.isArray(data.starters)) {
            state.starters = data.starters.map(s => ({
              num: Number(s.num) || 1,
              level: Number(s.level) || 5,
              shinyPreview: false,
              genderMode: s.genderProbability?.mode || '87.5-12.5',
              malePercent: s.genderProbability?.malePercent ?? 87.5
            }));
            patch.starters = state.starters;
            mergedParts.push('Starters');
          }
          if (document.getElementById('mergeZones').checked && Array.isArray(data.zones)) {
            const incomingZones = data.zones.map((z, idx) => ({
              id: z.id || `zone-${idx}`,
              name: z.name || `Zone ${idx + 1}`,
              subtitle: z.subtitle || '',
              region: z.region || 'Custom',
              terrain: z.terrain || 'grass',
              x: z.x ?? 50,
              y: z.y ?? 50,
              custom: Boolean(z.custom),
              encounters: (z.encounters || []).map(enc => ({
                num: Number(enc.num) || 1,
                weight: Number(enc.weight) || 10,
                minLv: Number(enc.minLv) || 2,
                maxLv: Number(enc.maxLv) || 5,
                genderMode: enc.genderProbability?.mode || '50-50',
                malePercent: enc.genderProbability?.malePercent ?? 50
              })),
              fixedEncounters: (z.fixedEncounters || []).map(f => ({
                num: Number(f.num) || 150,
                level: Number(f.level) || 50,
                shinyRule: f.shinyRule || 'global',
                oneTime: f.oneTime !== false,
                genderMode: f.genderProbability?.mode || 'genderless',
                malePercent: f.genderProbability?.malePercent ?? 0
              }))
            }));
            patch.zones = incomingZones;
            patch._replace_zones = true;
            state.zones = incomingZones;
            mergedParts.push('Grass & Fixed');
          }
          if (document.getElementById('mergeTrainers').checked && Array.isArray(data.trainers)) {
            const incomingTr = data.trainers.map((t, idx) => ({
              id: t.id || `trainer-${idx}`,
              name: t.name || `Trainer ${idx + 1}`,
              title: t.title || '',
              location: t.location || 'Kanto',
              category: t.category || 'Custom',
              custom: Boolean(t.custom),
              party: (t.party || []).map(m => ({
                num: Number(m.num) || 1,
                level: Number(m.level) || 10,
                heldItem: m.heldItem || 'None',
                shiny: Boolean(m.shiny)
              }))
            }));
            patch.trainers = incomingTr;
            patch._replace_trainers = true;
            state.trainers = incomingTr;
            mergedParts.push('Trainers');
          }
          if (document.getElementById('mergeMarts').checked && Array.isArray(data.pokemarts)) {
            const incomingMarts = data.pokemarts.map((m, idx) => ({
              id: m.id || `mart-${idx}`,
              name: m.name || `Mart ${idx + 1}`,
              location: m.location || 'Kanto',
              custom: Boolean(m.custom),
              items: (m.items || []).map(it => ({
                id: it.id || 'item',
                name: it.name || 'Item',
                price: Number(it.price) || 0
              }))
            }));
            patch.marts = incomingMarts;
            patch._replace_marts = true;
            state.marts = incomingMarts;
            mergedParts.push('Poké Marts');
          }
          saveState(patch, `merged ${mergedParts.join(', ')}`);
          renderAll();
          showToast(`Merged: ${mergedParts.join(', ')}`);
        } catch (err) {
          alert('Could not merge JSON: ' + err.message);
        }
        e.target.value = '';
      };
      reader.readAsText(file);
    });

    pollCollabState(true);
    setInterval(() => {
      fetch('/api/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: collabName, section: activeTabName })
      }).catch(() => {});
      pollCollabState(false);
    }, 2500);
  }

  // ==================== INIT ====================
  function renderAll() {
    updateBadges();
    renderStarters();
    renderZonesSidebar();
    renderZoneEditor();
    renderTrainersSidebar();
    renderTrainerEditor();
    renderMartsSidebar();
    renderMartEditor();
    renderWorldMap();
    renderWorldMapInspector();
    renderMoveMonsSidebar();
    renderMoveEditor();
    renderMegas();
    renderShinyConfig();
    populateSimZoneSelect();
    renderPokedex();
  }

  populateTypeFilters();
  initTabs();
  initTopbar();
  initTrainers();
  initMarts();
  initWorldMap();
  initMoves();
  initAbilityModal();
  initAbilityPickerModal();
  initMegas();
  initShinyControls();
  initPokedexFilters();
  initPickerModal();
  renderAll();
  initCollab();
})();
