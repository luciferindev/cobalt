/*
 * Cobalt Music Worker — Cloudflare Worker
 * Searches for tracks and proxies audio streams via Piped API.
 *
 * Deploy: wrangler deploy worker/worker.js --name cobalt-music
 * Or paste into Cloudflare Dashboard > Workers > Quick Edit
 *
 * Environment variable (optional):
 *   PIPED_INSTANCE — base URL of a Piped instance (default: pipedapi.kavin.rocks)
 */

const DEFAULT_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.in.projectsegfau.lt',
];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

/* ---- Piped helpers ---- */

async function pipedFetch(path, env) {
  const instances = env.PIPED_INSTANCE
    ? [env.PIPED_INSTANCE]
    : DEFAULT_INSTANCES;

  for (const base of instances) {
    try {
      const r = await fetch(`${base}${path}`, {
        headers: { 'User-Agent': 'Cobalt-Music/1.0' },
        cf: { cacheTtl: 300 },
      });
      if (r.ok) return await r.json();
    } catch { /* try next */ }
  }
  return null;
}

/* Search YouTube via Piped */
async function search(query, env) {
  const data = await pipedFetch(
    `/search?q=${encodeURIComponent(query)}&filter=music_songs`,
    env
  );
  if (!data || !data.items) return [];

  return data.items
    .filter(i => i.type === 'stream')
    .slice(0, 15)
    .map(i => ({
      id: i.url?.replace('/watch?v=', '') || '',
      name: i.title || 'Unknown',
      artist: i.uploaderName?.replace(' - Topic', '') || 'Unknown',
      duration: i.duration || 0,
      thumbnail: i.thumbnail || '',
    }));
}

/* Get audio stream URL for a video ID */
async function getStream(videoId, env) {
  const data = await pipedFetch(`/streams/${videoId}`, env);
  if (!data) return null;

  // prefer audio-only streams, highest bitrate
  const audioStreams = (data.audioStreams || [])
    .filter(s => s.mimeType?.startsWith('audio/'))
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

  if (audioStreams.length > 0) {
    return {
      url: audioStreams[0].url,
      mime: audioStreams[0].mimeType,
      bitrate: audioStreams[0].bitrate,
      title: data.title,
      artist: data.uploader?.replace(' - Topic', ''),
      duration: data.duration,
      thumbnail: data.thumbnailUrl,
    };
  }

  return null;
}

/* Proxy the actual audio bytes with proper headers */
async function proxyStream(videoId, env, request) {
  const stream = await getStream(videoId, env);
  if (!stream) {
    return new Response('Stream not found', { status: 404, headers: CORS });
  }

  const headers = { 'User-Agent': 'Cobalt-Music/1.0' };

  // forward range header for seeking
  const range = request.headers.get('Range');
  if (range) headers['Range'] = range;

  const resp = await fetch(stream.url, { headers });

  const outHeaders = {
    'Content-Type': stream.mime || 'audio/webm',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=3600',
    ...CORS,
  };

  // forward content-range for partial responses
  const cr = resp.headers.get('Content-Range');
  if (cr) outHeaders['Content-Range'] = cr;
  const cl = resp.headers.get('Content-Length');
  if (cl) outHeaders['Content-Length'] = cl;

  return new Response(resp.body, {
    status: resp.status,
    headers: outHeaders,
  });
}

/* ---- Trending / suggestions ---- */
async function trending(env) {
  const data = await pipedFetch('/trending?region=US', env);
  if (!data) return [];
  return data
    .filter(i => i.type === 'stream')
    .slice(0, 20)
    .map(i => ({
      id: i.url?.replace('/watch?v=', '') || '',
      name: i.title || 'Unknown',
      artist: i.uploaderName?.replace(' - Topic', '') || 'Unknown',
      duration: i.duration || 0,
      thumbnail: i.thumbnail || '',
    }));
}

/* ---- Router ---- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    // Health check
    if (url.pathname === '/' || url.pathname === '/health') {
      return json({ status: 'ok', service: 'cobalt-music' });
    }

    // Search: GET /search?q=<query>
    if (url.pathname === '/search') {
      const q = url.searchParams.get('q');
      if (!q) return json({ error: 'Missing q parameter' }, 400);
      const results = await search(q, env);
      return json({ results });
    }

    // Stream info: GET /info/<videoId>
    if (url.pathname.startsWith('/info/')) {
      const videoId = url.pathname.slice(6);
      if (!videoId) return json({ error: 'Missing video ID' }, 400);
      const info = await getStream(videoId, env);
      if (!info) return json({ error: 'Not found' }, 404);
      return json(info);
    }

    // Audio proxy: GET /stream/<videoId>
    if (url.pathname.startsWith('/stream/')) {
      const videoId = url.pathname.slice(8);
      if (!videoId) {
        return new Response('Missing video ID', { status: 400, headers: CORS });
      }
      return proxyStream(videoId, env, request);
    }

    // Trending: GET /trending
    if (url.pathname === '/trending') {
      const results = await trending(env);
      return json({ results });
    }

    return json({ error: 'Not found' }, 404);
  },
};
