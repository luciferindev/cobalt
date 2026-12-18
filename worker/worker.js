/*
 * Cobalt Music Worker — Cloudflare Worker
 * Searches for tracks and proxies audio streams via YouTube innertube API.
 *
 * Deploy: wrangler deploy worker/worker.js --name cobalt-music
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Range',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

/* ---- innertube constants ---- */

const INNERTUBE_BASE = 'https://www.youtube.com/youtubei/v1';
const INNERTUBE_KEY = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';

const WEB_CONTEXT = {
  client: {
    clientName: 'WEB',
    clientVersion: '2.20241126.01.00',
    hl: 'en',
    gl: 'US',
  },
};

// ANDROID client gives direct stream URLs (no cipher)
const ANDROID_CONTEXT = {
  client: {
    clientName: 'ANDROID',
    clientVersion: '19.29.37',
    androidSdkVersion: 30,
    hl: 'en',
    gl: 'US',
    platform: 'MOBILE',
    userAgent: 'com.google.android.youtube/19.29.37 (Linux; U; Android 11) gzip',
  },
};

// TV embed client — less restricted than WEB/ANDROID for player API
const TV_CONTEXT = {
  client: {
    clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
    clientVersion: '2.0',
    hl: 'en',
    gl: 'US',
  },
};

// Web embed client — another less-restricted option
const WEB_EMBED_CONTEXT = {
  client: {
    clientName: 'WEB_EMBEDDED_PLAYER',
    clientVersion: '1.20241126.01.00',
    hl: 'en',
    gl: 'US',
  },
};

const ANDROID_UA = 'com.google.android.youtube/19.29.37 (Linux; U; Android 11) gzip';
const WEB_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const CLIENT_NUMS = {
  'ANDROID': '3',
  'WEB': '1',
  'TVHTML5_SIMPLY_EMBEDDED_PLAYER': '85',
  'WEB_EMBEDDED_PLAYER': '56',
};

function getContext(clientName) {
  if (clientName === 'ANDROID') return ANDROID_CONTEXT;
  if (clientName === 'TVHTML5_SIMPLY_EMBEDDED_PLAYER') return TV_CONTEXT;
  if (clientName === 'WEB_EMBEDDED_PLAYER') return WEB_EMBED_CONTEXT;
  return WEB_CONTEXT;
}

/* ---- innertube helpers ---- */

async function innertubePost(endpoint, body, clientName = 'WEB') {
  const url = `${INNERTUBE_BASE}/${endpoint}?key=${INNERTUBE_KEY}`;
  const context = getContext(clientName);
  const ua = clientName === 'ANDROID' ? ANDROID_UA : WEB_UA;

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': ua,
      'X-YouTube-Client-Name': CLIENT_NUMS[clientName] || '1',
      'X-YouTube-Client-Version': context.client.clientVersion,
    },
    body: JSON.stringify({ context, ...body }),
  });

  if (!resp.ok) return null;
  return resp.json();
}

/* ---- Search ---- */

async function search(query) {
  const data = await innertubePost('search', {
    query,
    params: 'EgWKAQIIAQ%3D%3D', // filter: music songs
  });

  if (!data) return [];

  // walk the nested response to get video results
  const sections = data?.contents
    ?.twoColumnSearchResultsRenderer
    ?.primaryContents
    ?.sectionListRenderer
    ?.contents;

  if (!sections) return [];

  const results = [];

  for (const section of sections) {
    const items = section?.itemSectionRenderer?.contents;
    if (!items) continue;

    for (const item of items) {
      const v = item?.videoRenderer;
      if (!v) continue;

      // parse duration text like "3:45" into seconds
      const durText = v.lengthText?.simpleText || '';
      const durParts = durText.split(':').map(Number);
      let duration = 0;
      if (durParts.length === 3) duration = durParts[0] * 3600 + durParts[1] * 60 + durParts[2];
      else if (durParts.length === 2) duration = durParts[0] * 60 + durParts[1];

      // get best thumbnail
      const thumbs = v.thumbnail?.thumbnails || [];
      const thumb = thumbs[thumbs.length - 1]?.url || '';

      results.push({
        id: v.videoId || '',
        name: v.title?.runs?.[0]?.text || 'Unknown',
        artist: v.ownerText?.runs?.[0]?.text?.replace(/ - Topic$/, '') || 'Unknown',
        duration,
        thumbnail: thumb,
      });

      if (results.length >= 15) break;
    }
    if (results.length >= 15) break;
  }

  return results;
}

/* ---- Get stream URL ---- */

function pickAudio(formats) {
  const audio = formats
    .filter(f => f.mimeType?.startsWith('audio/') && f.url)
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  if (audio.length === 0) return null;
  return audio.find(s => s.mimeType?.includes('opus')) || audio[0];
}

async function getStreamInfo(videoId) {
  const playerBody = {
    videoId,
    playbackContext: {
      contentPlaybackContext: { signatureTimestamp: 20073 },
    },
    racyCheckOk: true,
    contentCheckOk: true,
  };

  // try clients in order: TV embed (least restricted) → web embed → Android → WEB
  const clients = [
    'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
    'WEB_EMBEDDED_PLAYER',
    'ANDROID',
    'WEB',
  ];

  let bestStream = null;
  let videoDetails = null;
  let method = '';

  for (const client of clients) {
    try {
      const data = await innertubePost('player', playerBody, client);
      if (!data) continue;
      if (!videoDetails && data.videoDetails) videoDetails = data.videoDetails;
      const formats = data?.streamingData?.adaptiveFormats || [];
      const audio = pickAudio(formats);
      if (audio) {
        bestStream = audio;
        method = client;
        break;
      }
    } catch { /* try next client */ }
  }

  // fallback: scrape watch page for ytInitialPlayerResponse
  if (!bestStream) {
    try {
      const pageResp = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
        headers: {
          'User-Agent': WEB_UA,
          'Accept-Language': 'en-US,en;q=0.9',
          'Cookie': 'CONSENT=PENDING+999',
        },
        redirect: 'follow',
      });
      const html = await pageResp.text();
      const match = html.match(/var\s+ytInitialPlayerResponse\s*=\s*(\{.+?\});\s*var\s/s);
      if (match) {
        const playerData = JSON.parse(match[1]);
        if (!videoDetails && playerData.videoDetails) videoDetails = playerData.videoDetails;
        const formats = playerData?.streamingData?.adaptiveFormats || [];
        const audio = pickAudio(formats);
        if (audio) {
          bestStream = audio;
          method = 'watch-page-scrape';
        }
      }
    } catch { /* give up */ }
  }

  if (!bestStream) return null;

  return {
    url: bestStream.url,
    mime: bestStream.mimeType?.split(';')[0] || 'audio/webm',
    bitrate: bestStream.bitrate,
    method,
    title: videoDetails?.title,
    artist: videoDetails?.author?.replace(/ - Topic$/, ''),
    duration: parseInt(videoDetails?.lengthSeconds || '0', 10),
    thumbnail: videoDetails?.thumbnail?.thumbnails?.slice(-1)?.[0]?.url || '',
  };
}

/* ---- Proxy audio bytes ---- */

async function proxyStream(videoId, request) {
  const stream = await getStreamInfo(videoId);
  if (!stream) {
    return new Response('Stream not found', { status: 404, headers: CORS });
  }

  const headers = { 'User-Agent': ANDROID_UA };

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

  const cr = resp.headers.get('Content-Range');
  if (cr) outHeaders['Content-Range'] = cr;
  const cl = resp.headers.get('Content-Length');
  if (cl) outHeaders['Content-Length'] = cl;

  return new Response(resp.body, {
    status: resp.status,
    headers: outHeaders,
  });
}

/* ---- Trending ---- */

async function trending() {
  const data = await innertubePost('browse', {
    browseId: 'FEmusic_trending',
  });

  // trending response is complex; fall back to a music search
  if (!data) {
    return search('trending music 2024');
  }

  // try to extract from browse response
  const tabs = data?.contents
    ?.twoColumnBrowseResultsRenderer?.tabs
    || data?.contents?.singleColumnBrowseResultsRenderer?.tabs
    || [];

  const results = [];

  for (const tab of tabs) {
    const sections = tab?.tabRenderer?.content?.sectionListRenderer?.contents || [];
    for (const section of sections) {
      const items = section?.itemSectionRenderer?.contents
        || section?.shelfRenderer?.content?.horizontalListRenderer?.items
        || [];
      for (const item of items) {
        const v = item?.videoRenderer || item?.compactVideoRenderer;
        if (!v || !v.videoId) continue;

        const durText = v.lengthText?.simpleText || '';
        const durParts = durText.split(':').map(Number);
        let duration = 0;
        if (durParts.length === 3) duration = durParts[0] * 3600 + durParts[1] * 60 + durParts[2];
        else if (durParts.length === 2) duration = durParts[0] * 60 + durParts[1];

        const thumbs = v.thumbnail?.thumbnails || [];

        results.push({
          id: v.videoId,
          name: v.title?.runs?.[0]?.text || v.title?.simpleText || 'Unknown',
          artist: v.ownerText?.runs?.[0]?.text?.replace(/ - Topic$/, '')
            || v.shortBylineText?.runs?.[0]?.text?.replace(/ - Topic$/, '')
            || 'Unknown',
          duration,
          thumbnail: thumbs[thumbs.length - 1]?.url || '',
        });

        if (results.length >= 20) break;
      }
      if (results.length >= 20) break;
    }
    if (results.length >= 20) break;
  }

  // if browse parsing failed, fall back to search
  if (results.length === 0) {
    return search('popular music');
  }

  return results;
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
      return json({ status: 'ok', service: 'cobalt-music', backend: 'innertube-v2' });
    }

    // Search: GET /search?q=<query>
    if (url.pathname === '/search') {
      const q = url.searchParams.get('q');
      if (!q) return json({ error: 'Missing q parameter' }, 400);
      try {
        const results = await search(q);
        return json({ results });
      } catch (e) {
        return json({ error: 'Search failed', detail: e.message }, 500);
      }
    }

    // Stream info: GET /info/<videoId>
    if (url.pathname.startsWith('/info/')) {
      const videoId = url.pathname.slice(6);
      if (!videoId) return json({ error: 'Missing video ID' }, 400);
      try {
        const info = await getStreamInfo(videoId);
        if (!info) return json({ error: 'Not found' }, 404);
        // don't expose the raw stream URL to the client
        const { url: _, ...safeInfo } = info;
        return json(safeInfo);
      } catch (e) {
        return json({ error: 'Info fetch failed', detail: e.message }, 500);
      }
    }

    // Audio proxy: GET /stream/<videoId>
    if (url.pathname.startsWith('/stream/')) {
      const videoId = url.pathname.slice(8);
      if (!videoId) {
        return new Response('Missing video ID', { status: 400, headers: CORS });
      }
      try {
        return await proxyStream(videoId, request);
      } catch (e) {
        return new Response(`Stream error: ${e.message}`, { status: 500, headers: CORS });
      }
    }

    // Trending: GET /trending
    if (url.pathname === '/trending') {
      try {
        const results = await trending();
        return json({ results });
      } catch (e) {
        return json({ error: 'Trending failed', detail: e.message }, 500);
      }
    }

    return json({ error: 'Not found' }, 404);
  },
};
