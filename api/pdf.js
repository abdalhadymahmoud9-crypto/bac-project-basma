const fs = require('fs');
const path = require('path');

const SETS = {
  'bac-project': ['bac-project.1.b64', 'bac-project.2.b64', 'bac-project.3.b64'],
  'bac-presentation': ['bac-presentation.1.b64', 'bac-presentation.2.b64'],
};

async function readChunk(name, req) {
  const candidates = [
    path.join(process.cwd(), 'data', name),
    path.join('/var/task', 'data', name),
  ];
  for (const p of candidates) {
    try {
      return fs.readFileSync(p, 'utf8');
    } catch (e) {}
  }
  try {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const r = await fetch(proto + '://' + host + '/data/' + name);
    if (r.ok) return await r.text();
  } catch (e) {}
  return null;
}

module.exports = async (req, res) => {
  const key = String((req.query && req.query.f) || '');
  const files = SETS[key];
  if (!files) {
    res.statusCode = 404;
    res.end('Not found');
    return;
  }
  let b64 = '';
  for (const f of files) {
    const txt = await readChunk(f, req);
    if (txt === null) {
      res.statusCode = 500;
      res.end('Missing chunk: ' + f);
      return;
    }
    b64 += txt;
  }
  const buf = Buffer.from(b64.replace(/\s+/g, ''), 'base64');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="' + key + '.pdf"');
  res.setHeader('Content-Length', String(buf.length));
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.statusCode = 200;
  res.end(buf);
};
