// Shared store helper for Vercel Serverless Functions (supports Upstash Redis / Vercel KV)
const KEY_PROJECT = 'radicalred:project:v1';
const KEY_CLIENTS = 'radicalred:clients:v1';
const KEY_ACTIVITY = 'radicalred:activity:v1';

function getRedisCreds() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

async function redisCmd(creds, ...args) {
  const res = await fetch(creds.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  const data = await res.json();
  return data.result;
}

async function getJson(creds, key, fallback) {
  const raw = await redisCmd(creds, 'GET', key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function setJson(creds, key, value) {
  await redisCmd(creds, 'SET', key, JSON.stringify(value));
}

function mergeSection(current, patch) {
  if (!current) return patch;
  const out = { ...current };

  for (const key of ['starters', 'regionalStarters', 'shinyDenominator', 'shinyCharm', 'customMoves', 'keyStoneSource', 'enabledMegas']) {
    if (key in patch) out[key] = patch[key];
  }

  if (patch.learnsets && typeof patch.learnsets === 'object') {
    out.learnsets = { ...(out.learnsets || {}), ...patch.learnsets };
  }

  for (const listKey of ['zones', 'trainers', 'marts', 'mapItems']) {
    if (Array.isArray(patch[listKey])) {
      if (patch['_replace_' + listKey]) {
        out[listKey] = patch[listKey];
      } else {
        const existing = new Map((out[listKey] || []).filter(i => i && i.id).map(i => [i.id, i]));
        const order = (out[listKey] || []).filter(i => i && i.id).map(i => i.id);
        for (const item of patch[listKey]) {
          if (!item || !item.id) continue;
          if (!existing.has(item.id)) order.unshift(item.id);
          existing.set(item.id, item);
        }
        out[listKey] = order.map(id => existing.get(id)).filter(Boolean);
      }
    }
  }
  return out;
}

module.exports = {
  KEY_PROJECT,
  KEY_CLIENTS,
  KEY_ACTIVITY,
  getRedisCreds,
  getJson,
  setJson,
  mergeSection
};
