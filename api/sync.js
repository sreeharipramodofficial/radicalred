const {
  KEY_PROJECT,
  KEY_CLIENTS,
  KEY_ACTIVITY,
  getRedisCreds,
  getJson,
  setJson,
  mergeSection
} = require('./_store');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const creds = getRedisCreds();
  if (!creds) return res.status(200).json({ cloudEnabled: false, version: 0 });

  const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const user = String(payload.user || 'Guest').trim().slice(0, 24);
  const note = String(payload.note || 'updated project').trim().slice(0, 80);
  const patch = payload.patch || {};

  const clients = await getJson(creds, KEY_CLIENTS, {});
  clients[user] = { lastSeen: Date.now(), section: payload.section || 'starters' };
  await setJson(creds, KEY_CLIENTS, clients);

  const proj = await getJson(creds, KEY_PROJECT, { version: 0, state: null, updatedBy: null });
  if (payload.init && proj.state) {
    return res.status(200).json({ cloudEnabled: true, version: proj.version, state: proj.state });
  }

  const newState = payload.fullReset ? patch : mergeSection(proj.state, patch);
  proj.version = (proj.version || 0) + 1;
  proj.state = newState;
  proj.updatedBy = user;
  proj.updatedAt = Date.now();
  await setJson(creds, KEY_PROJECT, proj);

  const activity = await getJson(creds, KEY_ACTIVITY, []);
  activity.push(`${user}: ${note}`);
  if (activity.length > 20) activity.splice(0, activity.length - 20);
  await setJson(creds, KEY_ACTIVITY, activity);

  return res.status(200).json({ cloudEnabled: true, version: proj.version, state: proj.state });
};
