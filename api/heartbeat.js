const { KEY_CLIENTS, getRedisCreds, getJson, setJson } = require('./_store');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const creds = getRedisCreds();
  if (!creds) return res.status(200).json({ ok: true, cloudEnabled: false });

  const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const name = String(payload.name || 'Guest').trim().slice(0, 24);
  const section = payload.section || 'starters';

  const clients = await getJson(creds, KEY_CLIENTS, {});
  clients[name] = { lastSeen: Date.now(), section };
  await setJson(creds, KEY_CLIENTS, clients);

  return res.status(200).json({ ok: true, cloudEnabled: true });
};
