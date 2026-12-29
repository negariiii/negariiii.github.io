module.exports = async function handler(req, res) {
  const { serveStudio } = await import('../server/studio-provider.mjs');
  return serveStudio(req, res);
};
