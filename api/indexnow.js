// IndexNow: tells Bing (and Yandex, Seznam, Naver, Yep) which URLs changed, so they crawl them right away.
// Called once a day by the Vercel cron (vercel.json) and by hand after a deploy: /api/indexnow?force=1
// Without force, it only submits when the site was redeployed in the last 26 hours.
const HOST = 'www.enollafritz.me';
const KEY = 'b1952a21f9ae9d7dbc7bf7472f1c8ebe'; // public by design: the same key is served at /<KEY>.txt

module.exports = async (req, res) => {
  try {
    const force = req.query && req.query.force === '1';
    const head = await fetch(`https://${HOST}/`, { method: 'HEAD', headers: { 'Cache-Control': 'no-cache' } });
    const lastModified = head.headers.get('last-modified');
    const ageHours = lastModified ? (Date.now() - Date.parse(lastModified)) / 36e5 : Infinity;
    if (!force && ageHours > 26) {
      return res.status(200).json({ sent: false, reason: 'site inchangé depuis plus de 26 h', lastModified });
    }
    const sitemap = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
    const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).concat(`https://${HOST}/llms.txt`);
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
    });
    const accepted = r.status === 200 || r.status === 202;
    return res.status(accepted ? 200 : 502).json({ sent: accepted, indexnowStatus: r.status, urlList, lastModified, forced: force });
  } catch (e) {
    return res.status(500).json({ sent: false, error: String(e) });
  }
};
