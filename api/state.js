const {
  KEY_PROJECT,
  KEY_CLIENTS,
  KEY_ACTIVITY,
  getRedisCreds,
  getJson
} = require('./_store');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const creds = getRedisCreds();
  if (!creds) {
    return res.status(200).json({
      cloudEnabled: false,
      version: 0,
      state: null,
      updatedBy: null,
      activity: [],
      collaborators: [],
      lanUrl: `https://${req.headers.host || 'radicalred-designer.vercel.app'}`
    });
  }

  const proj = await getJson(creds, KEY_PROJECT, { version: 0, state: null, updatedBy: null });
  const clients = await getJson(creds, KEY_CLIENTS, {});
  const activity = await getJson(creds, KEY_ACTIVITY, []);
  const now = Date.now();
  const active = Object.entries(clients)
    .filter(([, v]) => now - (v.lastSeen || 0) < 20000)
    .map(([name, v]) => ({ name, section: v.section || 'starters' }));

  return res.status(200).json({
    cloudEnabled: true,
    version: proj.version || 0,
    state: proj.state || null,
    updatedBy: proj.updatedBy || null,
    activity: activity.slice(-6),
    collaborators: active,
    lanUrl: `https://${req.headers.host || 'radicalred-designer.vercel.app'}`
  });
};
