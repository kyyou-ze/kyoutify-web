/* Kyoutify download site
   APK diambil otomatis dari rilis GitHub terbaru yang punya aset .apk.
   Workflow "Build Kyoutify APK" menerbitkan rilis baru setiap build. */

(() => {
  'use strict';

  const REPO = 'kyyou-ze/kyoutify-';
  const RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=10`;
  const RELEASES_PAGE = `https://github.com/${REPO}/releases`;
  const PROXY_API = 'api/release';
  const CACHE_KEY = 'kyoutify-release-v3';
  const FALLBACK_SIZE = '±21 MB';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------------------------------------------------------- reveal + ui */

  const header = $('#site-header');
  const onScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 12);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* ---------------------------------------------------------- formatting */

  function formatSize(bytes) {
    if (!bytes || Number.isNaN(Number(bytes))) return FALLBACK_SIZE;
    const mb = Number(bytes) / (1024 * 1024);
    if (mb < 1) return `${Math.max(1, Math.round(mb * 1024))} KB`;
    return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1).replace('.0', '')} MB`;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }

  function versionLabel(release) {
    const tag = release.tag_name || '';
    const name = release.name || '';
    const fromTag = tag.match(/build[-_.]?(\d+)\b/i);
    const fromName = name.match(/#\s*(\d+)\b/);
    const num = fromTag ? fromTag[1] : fromName ? fromName[1] : null;
    if (num) return `Build #${num}`;
    if (name) return name.replace(/^Kyoutify\s*(build\s*)?/i, '').trim() || name;
    return tag || 'Terbaru';
  }

  // Metadata mengikuti domain saat ini: aman dipakai di GitHub Pages,
  // Vercel, subdomain, maupun path seperti /kyoutify/.
  function baseUrl() {
    let path = location.pathname;
    if (/\/index\.html?$/i.test(path)) path = path.replace(/\/index\.html?$/i, '/');
    if (!path.endsWith('/')) path = `${path}/`;
    return `${location.origin}${path}`;
  }

  function syncBaseMetadata() {
    const base = baseUrl();
    const canonical = $('link[rel="canonical"]');
    if (canonical) canonical.href = base;

    const setMeta = (selector, value) => {
      const el = $(selector);
      if (el) el.setAttribute('content', value);
    };
    setMeta('meta[property="og:url"]', base);
    setMeta('meta[property="og:image"]', `${base}assets/img/og.png`);
    setMeta('meta[name="twitter:image"]', `${base}assets/img/og.png`);

    const schema = $('script[type="application/ld+json"]');
    if (schema) {
      try {
        const json = JSON.parse(schema.textContent);
        json.image = `${base}assets/img/icon-512.png`;
        schema.textContent = JSON.stringify(json, null, 2);
      } catch (_) { /* biarkan schema statis */ }
    }
  }

  /* ---------------------------------------------------------- apply state */

  function apply(data) {
    const url = data.url || RELEASES_PAGE;

    $$('[data-download]').forEach((link) => {
      link.href = url;
      if (data.filename) {
        link.setAttribute('download', data.filename);
      } else {
        link.removeAttribute('download');
      }
    });

    $$('[data-version]').forEach((el) => { el.textContent = data.version || 'Build terbaru'; });
    $$('[data-size]').forEach((el) => { el.textContent = data.size || FALLBACK_SIZE; });
    $$('[data-date]').forEach((el) => { el.textContent = data.date || '—'; });
    $$('[data-filename]').forEach((el) => { el.textContent = data.filename || 'kyoutify.apk'; });

    $$('[data-release-link]').forEach((link) => {
      if (data.releaseUrl) link.href = data.releaseUrl;
    });

    const schema = $('script[type="application/ld+json"]');
    if (schema && data.url) {
      try {
        const json = JSON.parse(schema.textContent);
        json.downloadUrl = data.url;
        schema.textContent = JSON.stringify(json);
      } catch (_) { /* biarkan schema statis */ }
    }
  }

  function normalizeRelease(release) {
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const apk = assets.find((asset) => /\.apk$/i.test(asset.name || ''));
    if (release.draft || !apk) return null;

    return {
      version: versionLabel(release),
      size: formatSize(apk.size),
      date: formatDate(release.published_at || release.created_at),
      url: apk.browser_download_url,
      filename: apk.name,
      releaseUrl: release.html_url || RELEASES_PAGE,
      tag: release.tag_name || '',
      fetchedAt: Date.now(),
    };
  }

  function normalizeProxy(payload) {
    if (!payload || !payload.asset || !payload.asset.url) return null;
    const release = { tag_name: payload.tag || '', name: payload.name || '' };
    return {
      version: versionLabel(release),
      size: formatSize(payload.asset.size),
      date: formatDate(payload.published_at),
      url: payload.asset.url,
      filename: payload.asset.name || 'kyoutify.apk',
      releaseUrl: payload.html_url || RELEASES_PAGE,
      tag: payload.tag || '',
      fetchedAt: Date.now(),
    };
  }

  async function fetchLatest() {
    // Di Vercel, /api/release selalu mengambil data terbaru dan bisa memakai
    // token server opsional. Di hosting statis, proxy tidak ada dan
    // permintaan otomatis jatuh ke GitHub API.
    try {
      const local = await fetch(PROXY_API, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (local.ok) {
        const latest = normalizeProxy(await local.json());
        if (latest) return latest;
      }
    } catch (_) { /* proxy tidak tersedia */ }

    const response = await fetch(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status}`);

    const releases = await response.json();
    return Array.isArray(releases)
      ? releases.map(normalizeRelease).find(Boolean)
      : null;
  }

  function readCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!cached || !cached.data || !cached.data.url) return null;
      return cached;
    } catch (_) {
      return null;
    }
  }

  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
    } catch (_) { /* private mode / storage penuh */ }
  }

  async function loadRelease() {
    // Cache lokal hanya dipakai bila API gagal, bukan untuk menunda update.
    const cached = readCache();

    try {
      const latest = await fetchLatest();

      if (!latest) {
        // Belum ada rilis berisi APK. Pakai cache terakhir atau halaman rilis.
        if (cached) {
          apply(cached.data);
        } else {
          apply({
            version: 'Build terbaru',
            size: FALLBACK_SIZE,
            date: '—',
            url: RELEASES_PAGE,
            filename: 'kyoutify.apk',
            releaseUrl: RELEASES_PAGE,
          });
        }
        return;
      }

      apply(latest);
      writeCache(latest);
    } catch (error) {
      // Offline / rate limit: cache lama tetap dipakai bila ada.
      if (cached) {
        apply(cached.data);
      } else {
        console.info('Kyoutify: memakai tautan rilis statis.', error);
      }
    }
  }

  syncBaseMetadata();
  loadRelease();
})();
