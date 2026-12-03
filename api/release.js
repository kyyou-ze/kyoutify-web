/* Serverless proxy opsional untuk Vercel.
   Selalu mengambil rilis terbaru tanpa cache CDN agar APK baru langsung
   terlihat. Token server opsional membuat kuota GitHub API lebih lega.

   Di GitHub Pages / hosting statis, file ini tidak dieksekusi; main.js
   otomatis memakai GitHub API langsung sebagai fallback. */

const REPO = process.env.KYOUTIFY_REPO || 'kyyou-ze/kyoutify-';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=10`;

function pickApkRelease(releases) {
  if (!Array.isArray(releases)) return null;

  for (const release of releases) {
    if (release.draft) continue;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const apk = assets.find((asset) => /\.apk$/i.test(asset.name || ''));
    if (apk) return { release, apk };
  }
  return null;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // Selalu ambil data terbaru. GitHub API sendiri sudah cukup cepat;
  // cache lama membuat APK baru terasa telat muncul di situs.
  res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');

  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'kyoutify-web',
    };
    if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

    const response = await fetch(RELEASES_API, { headers });
    if (!response.ok) throw new Error(`GitHub API ${response.status}`);

    const releases = await response.json();
    const picked = pickApkRelease(releases);

    if (!picked) {
      res.status(404).json({ error: 'Belum ada rilis berisi APK' });
      return;
    }

    const { release, apk } = picked;
    res.status(200).json({
      tag: release.tag_name || '',
      name: release.name || '',
      published_at: release.published_at || release.created_at || '',
      html_url: release.html_url || '',
      asset: {
        name: apk.name,
        size: apk.size,
        url: apk.browser_download_url,
      },
    });
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'GitHub tidak dapat dihubungi' });
  }
};
