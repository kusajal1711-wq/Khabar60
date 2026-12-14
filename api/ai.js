let cachedModel = '';

function decodeHtml(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getMeta(html, name) {
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`, 'i');
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtml(m[1]) : '';
}

async function fetchTextSafe(url, ms = 3500, extraHeaders = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        ...extraHeaders
      }
    });
    if (!res.ok) return '';
    return await res.text();
  } catch {
    return '';
  } finally {
    clearTimeout(t);
  }
}

async function extractFromUrl(rawUrl) {
  const url = rawUrl.trim();
  const result = { title: '', text: '', image: '', source: '' };

  const xMatch = url.match(/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)/i);
  if (xMatch) {
    const [, user, tweetId] = xMatch;
    result.source = `@${user} (X)`;
    try {
      const fxText = await fetchTextSafe(`https://api.fxtwitter.com/${user}/status/${tweetId}`, 4000, {
        'User-Agent': 'BharatSnapBot/1.0'
      });
      if (fxText) {
        const data = JSON.parse(fxText);
        const tw = data.tweet;
        if (tw) {
          result.text = tw.text || '';
          result.title = result.text.slice(0, 120);
          result.source = tw.author?.name ? `${tw.author.name} (@${user})` : `@${user}`;
          if (tw.media?.photos?.[0]?.url) result.image = tw.media.photos[0].url;
          else if (tw.media?.videos?.[0]?.thumbnail_url) result.image = tw.media.videos[0].thumbnail_url;
          if (result.text) return result;
        }
      }
    } catch {}

    try {
      const oeText = await fetchTextSafe(`https://publish.twitter.com/oembed?url=${encodeURIComponent(url)}`, 3500);
      if (oeText) {
        const d = JSON.parse(oeText);
        result.text = decodeHtml(d.html || '');
        result.title = result.text.slice(0, 120);
        if (d.author_name) result.source = d.author_name;
        return result;
      }
    } catch {}
    return result;
  }

  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytMatch) {
    const vid = ytMatch[1];
    result.image = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    result.source = 'YouTube';
    try {
      const oeText = await fetchTextSafe(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vid}&format=json`, 3500);
      if (oeText) {
        const d = JSON.parse(oeText);
        result.title = d.title || '';
        result.text = d.title || '';
        if (d.author_name) result.source = `${d.author_name} (YT)`;
      }
    } catch {}
    return result;
  }

  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    result.source = host.split('.')[0].toUpperCase();
    const html = await fetchTextSafe(url, 4000);
    if (html) {
      const ogTitle = getMeta(html, 'og:title') || decodeHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const ogDesc = getMeta(html, 'og:description') || getMeta(html, 'description');
      const ogImg = getMeta(html, 'og:image') || getMeta(html, 'twitter:image');
      const siteName = getMeta(html, 'og:site_name');
      if (siteName) result.source = siteName;

      const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
        .map(m => decodeHtml(m[1]))
        .filter(p => p.length > 45 && !/cookie|subscribe|sign in|copyright/i.test(p))
        .slice(0, 8)
        .join(' ');

      result.title = ogTitle;
      result.text = `${ogTitle}. ${ogDesc} ${paras}`.trim().slice(0, 2600);
      if (ogImg && ogImg.startsWith('http') && !/googleusercontent\.com\/news/i.test(ogImg)) {
        result.image = ogImg;
      }
    }
  } catch {}

  return result;
}

function isGoodPhotoUrl(u) {
  if (!u || !u.startsWith('http')) return false;
  if (/\.svg(\?|$)\vert{}\.gif(\?\vert{}$)|shutterstock|gettyimages|alamy|istockphoto|dreamstime|123rf|depositphotos|vecteezy|freepik|favicon|sprite|placeholder|blank|1x1|googleusercontent\.com\/news/i.test(u)) {
    return false;
  }
  return true;
}

async function searchDuckDuckGoImages(query) {
  const found = [];
  try {
    const pageHtml = await fetchTextSafe(
      `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`,
      3000,
      { 'Accept-Language': 'en-IN,en;q=0.9' }
    );
    const vqdMatch = pageHtml.match(/vqd=["']?([\d-]+)["']?/i) || pageHtml.match(/vqd=([\d-]+)/i);
    if (!vqdMatch) return found;

    const jsonText = await fetchTextSafe(
      `https://duckduckgo.com/i.js?l=in-en&o=json&q=${encodeURIComponent(query)}&vqd=${encodeURIComponent(vqdMatch[1])}&f=,,,&p=1`,
      3200,
      {
        'Referer': 'https://duckduckgo.com/',
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      }
    );
    if (!jsonText) return found;
    const data = JSON.parse(jsonText);
    const results = (data.results || []).filter(r => isGoodPhotoUrl(r.image || r.thumbnail) && (r.width || 500) >= 350);

    results.sort((a, b) => {
      const ra = (a.height || 1) / (a.width || 1);
      const rb = (b.height || 1) / (b.width || 1);
      return (rb >= 0.8 ? 1 : 0) - (ra >= 0.8 ? 1 : 0);
    });

    for (const r of results) {
      const img = r.image || r.thumbnail;
      const ratio = (r.height || 1) / (r.width || 1);
      const tag = ratio > 1.15 ? 'Portrait' : ratio >= 0.85 ? 'Square' : 'Web';
      found.push({ url: img, label: tag });
      if (found.length >= 5) break;
    }
  } catch {}
  return found;
}

async function searchBingAllSizes(query) {
  const found = [];
  try {
    const html = await fetchTextSafe(
      `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&qft=+filterui:imagesize-large`,
      3200,
      { 'Accept-Language': 'en-IN,en;q=0.9' }
    );
    if (!html) return found;
    const matches = html.matchAll(/murl&quot;:&quot;(https?:\/\/[^&]+)&quot;/gi);
    for (const m of matches) {
      const u = m[1].replace(/\\u003d/g, '=').replace(/\\u0026/g, '&').replace(/&amp;/g, '&').trim();
      if (isGoodPhotoUrl(u) && !found.some(p => p.url === u)) {
        found.push({ url: u, label: 'Search' });
        if (found.length >= 4) break;
      }
    }
  } catch {}
  return found;
}

async function searchWikiAndCommons(query) {
  const found = [];
  await Promise.allSettled([
    (async () => {
      const txt = await fetchTextSafe(
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=4&prop=pageimages&pithumbsize=1080&format=json`,
        2800,
        { 'User-Agent': 'BharatSnapNewsBot/1.0' }
      );
      if (!txt) return;
      const data = JSON.parse(txt);
      const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
      for (const p of pages) {
        if (p?.thumbnail?.source && isGoodPhotoUrl(p.thumbnail.source)) {
          found.push({ url: p.thumbnail.source, label: 'Portrait' });
        }
      }
    })(),
    (async () => {
      const txt = await fetchTextSafe(
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=4&prop=imageinfo&iiprop=url|mime&iiurlwidth=1080&format=json`,
        2800,
        { 'User-Agent': 'BharatSnapNewsBot/1.0' }
      );
      if (!txt) return;
      const data = JSON.parse(txt);
      const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
      for (const p of pages) {
        const info = p?.imageinfo?.[0];
        if (info && /^image\/(jpeg|jpg|png|webp)$/i.test(info.mime || '')) {
          const u = info.thumburl || info.url;
          if (isGoodPhotoUrl(u)) found.push({ url: u, label: 'Photo' });
        }
      }
    })()
  ]);
  return found;
}

async function searchNewsArticlePhotos(query) {
  const found = [];
  try {
    const xml = await fetchTextSafe(
      `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&mkt=en-IN`,
      2800
    );
    if (!xml) return found;
    const blocks = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(m => m[1]).slice(0, 3);
    for (const b of blocks) {
      const thumbMatch = b.match(/<News:Image>([^<]+)<\/News:Image>/i);
      if (thumbMatch) {
        let tUrl = decodeHtml(thumbMatch[1]);
        if (tUrl.includes('bing.com/th?id=')) {
          tUrl = tUrl.replace(/&w=\d+/g, '').replace(/&h=\d+/g, '').replace(/&c=\d+/g, '') + '&w=1080';
        }
        if (isGoodPhotoUrl(tUrl)) found.push({ url: tUrl, label: 'News' });
      }
      if (found.length >= 2) break;
    }
  } catch {}
  return found;
}

async function searchVerifiedRealPhotos(query) {
  const cleanQ = (query || '').replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleanQ) return [];

  const [ddgRes, bingRes, wikiRes, newsRes] = await Promise.allSettled([
    searchDuckDuckGoImages(cleanQ),
    searchBingAllSizes(cleanQ),
    searchWikiAndCommons(cleanQ),
    searchNewsArticlePhotos(cleanQ)
  ]);

  const photos = [];
  const addList = (list, limit = 10) => {
    let added = 0;
    for (const item of list) {
      if (added >= limit) break;
      if (item && item.url && !photos.some(p => p.url === item.url)) {
        photos.push(item);
        added++;
      }
    }
  };

  if (ddgRes.status === 'fulfilled') addList(ddgRes.value, 4);
  if (wikiRes.status === 'fulfilled') addList(wikiRes.value, 3);
  if (bingRes.status === 'fulfilled') addList(bingRes.value, 3);
  if (newsRes.status === 'fulfilled') addList(newsRes.value, 2);

  return photos.slice(0, 10);
}

function makeAiImageUrl(promptText) {
  const clean = (promptText || 'breaking news editorial photo India')
    .replace(/[^\w\s,.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  const q = encodeURIComponent(`${clean}, realistic editorial photojournalism, dramatic lighting, vertical 3:4 framing, no text, no watermark`);
  return `https://image.pollinations.ai/prompt/${q}?width=960&height=1280&nologo=true&seed=${Date.now() % 99999}`;
}

async function getAvailableModels(apiKey) {
  const candidates = [];
  if (cachedModel) candidates.push(cachedModel);

  try {
    const txt = await fetchTextSafe(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`, 3500);
    if (txt) {
      const data = JSON.parse(txt);
      const valid = (data.models || [])
        .filter(m =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          /gemini/i.test(m.name) &&
          !/embedding|tts|image|audio|vision|robotics|computer-use/i.test(m.name)
        )
        .map(m => m.name.replace(/^models\//, ''));

      valid.sort((a, b) => {
        const aFlash = /flash/i.test(a) ? 1 : 0;
        const bFlash = /flash/i.test(b) ? 1 : 0;
        if (bFlash !== aFlash) return bFlash - aFlash;
        return b.localeCompare(a);
      });

      for (const m of valid) {
        if (!candidates.includes(m)) candidates.push(m);
      }
    }
  } catch {}

  for (const fb of ['gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-3-flash-preview']) {
    if (!candidates.includes(fb)) candidates.push(fb);
  }
  return candidates.slice(0, 6);
}

async function runGeminiJson(prompt, temp = 0.4) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY missing in Vercel Environment Variables');

  const models = await getAvailableModels(apiKey);
  let lastErr = 'No working Gemini model found';

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: temp }
      })
    });

    if (res.ok) {
      cachedModel = model;
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      return JSON.parse(cleaned);
    }

    const errText = await res.text();
    lastErr = `Gemini (${model}) ${res.status}: ${errText.slice(0, 120)}`;
    if (res.status === 404 || res.status === 400 || res.status === 429) {
      if (cachedModel === model) cachedModel = '';
      continue;
    }
    throw new Error(lastErr);
  }

  throw new Error(lastErr);
}

// ZERO Repetition + More Text on TOP (Modern Direct Style) + Minimal Crisp Text on BOTTOM
async function callGemini(title, summary, attempt = 1) {
  const angleNote = attempt > 1
    ? `\nIMPORTANT (Attempt #${attempt}): Pick a COMPLETELY FRESH angle, different facts/details, and new wording than before.`
    : '';

  const prompt = `You are the Chief Digital Editor of BharatSnap on X (Twitter).
Read the FULL news carefully.${angleNote}

STRICT EDITORIAL RULES:
1. ZERO REPETITION: Never repeat the same sentence or fact across hiTop, hiLine1, hiSub, and hiSummary. Each section MUST add a DIFFERENT piece of information!
2. BAN OLD TV NEWS CLICHÉS: NEVER use boring old-style phrases like "विवादित बयान", "बड़ा बयान", "मचा बवाल", "बड़ी खबर", "बड़ा खुलासा", "धमाकेदार". Write direct, sharp, modern journalism like top X news pages.
3. MORE TEXT ON TOP, LESS ON BOTTOM:
   - TOP (hiTop / enTop) carries the main 2-line punchy news/statement/fact (55 to 95 chars).
   - BOTTOM stays minimal & crisp: hiLine1 is a short 1-line second detail (max 34 chars), hiLine2 MUST be "" (empty), and hiSub is a short 1-line quote, number, or impact (35 to 60 chars) inside the highlight box.

Return ONLY valid JSON with these 12 keys:
{
  "hiSummary": "STRICTLY 215 to 245 chars. Sharp Hindi (Devanagari) X post giving the FULLER context, location/background, and real impact that complements the card (do NOT just copy hiTop word-for-word). NO hashtags, NO 'रिपोर्ट के मुताबिक'.",
  "enSummary": "STRICTLY 215 to 245 chars. Sharp English X post giving fuller context, background, and impact without repeating enTop. NO hashtags.",
  "hiTop": "HINDI (Devanagari ONLY), 55 to 95 chars (2-3 crisp lines at TOP of image). Direct, modern, factual headline or exact quote — NO old TV clichés like 'विवादित बयान' or 'बड़ा बयान'!",
  "enTop": "English, 55 to 95 chars (2-3 crisp lines at TOP of image). Direct, modern headline/quote.",
  "hiLine1": "HINDI (Devanagari ONLY), max 34 chars. ONE short extra fact or speaker context below photo (MUST NOT repeat hiTop).",
  "hiLine2": "",
  "hiSub": "HINDI (Devanagari ONLY), 35 to 60 chars. A crisp direct quote, key number, or impact for the bottom highlight box (MUST NOT repeat hiTop or hiLine1; use a question only rarely).",
  "enLine1": "English, max 34 chars. ONE short extra fact below photo (no repetition).",
  "enLine2": "",
  "enSub": "English, 35 to 60 chars. Crisp quote, number, or impact (no repetition).",
  "imageQuery": "2 to 4 exact English keywords of the main person, company, or event for finding a real news photo.",
  "aiPrompt": "Short vivid English photojournalism scene description (14 to 22 words), no text or logos."
}

News Title: ${title}
Full News Details: ${summary || title}`;

  const data = await runGeminiJson(prompt, attempt > 1 ? 0.78 : 0.42);
  data.xTop = data.hiTop || data.enTop || '';
  data.xLine1 = data.hiLine1 || data.enLine1 || '';
  data.xLine2 = data.hiLine2 || '';
  data.xSub = data.hiSub || data.enSub || '';
  return data;
}

async function extractImageKeywords(title, summary) {
  try {
    const prompt = `Extract exact English search keywords for finding a REAL news photograph of the main person, company, team, or event in this news.
Return ONLY valid JSON:
{
  "imageQuery": "2 to 4 exact English keywords (e.g. 'Digvijaya Singh', 'Yogi Adityanath', 'Rohit Sharma cricket'). Short and exact English.",
  "aiPrompt": "12 to 20 words realistic English photojournalism scene depicting this exact news topic, no text."
}

News Title: ${title}
News Details: ${summary || title}`;

    const data = await runGeminiJson(prompt, 0.3);
    return {
      imageQuery: (data.imageQuery || '').trim(),
      aiPrompt: (data.aiPrompt || '').trim()
    };
  } catch {
    return { imageQuery: title.slice(0, 50), aiPrompt: title.slice(0, 120) };
  }
}

async function buildAiMergePrompt(title, summary, keywords) {
  try {
    const prompt = `Create a single dramatic, realistic composite editorial news artwork prompt that seamlessly merges the key subjects/elements of this news story into one unified vertical 3:4 visual.
Return ONLY valid JSON:
{
  "mergePrompt": "18 to 26 words vivid English description merging the key subjects/locations/symbols of this story seamlessly in one frame, photorealistic editorial style, no text, no logos."
}

Keywords: ${keywords}
News Title: ${title}
News Details: ${summary || title}`;
    const data = await runGeminiJson(prompt, 0.5);
    return (data.mergePrompt || '').trim();
  } catch {
    return `dramatic seamless composite news visual merging ${keywords || title}`;
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET' && req.query.proxy) {
    try {
      const imgRes = await fetch(req.query.proxy, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
        }
      });
      if (!imgRes.ok) return res.status(404).end();
      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buf);
    } catch {
      return res.status(500).end();
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const {
    action,
    title = '',
    summary = '',
    link = '',
    url = '',
    mode = 'auto',
    searchQuery = '',
    aiPrompt = '',
    attempt = 1
  } = req.body || {};

  try {
    if (action === 'from_url') {
      if (!url) return res.status(400).json({ error: 'Link daalein' });
      const extracted = await extractFromUrl(url);
      if (!extracted.text && !extracted.title) {
        return res.status(400).json({ error: 'Is link se news read nahi ho paayi (site ne block kiya hai).' });
      }
      const ai = await callGemini(extracted.title || extracted.text.slice(0, 120), extracted.text, attempt);

      const kw = ai.imageQuery || extracted.title || '';
      const photos = await searchVerifiedRealPhotos(kw);
      if (extracted.image) {
        photos.unshift({ url: extracted.image, label: 'Original' });
      }

      return res.status(200).json({
        ...ai,
        image: photos[0]?.url || '',
        photos,
        source: extracted.source || '',
        extractedTitle: extracted.title || ''
      });
    }

    if (action === 'summarize') {
      let fullDetails = summary || title;
      if (link && link.startsWith('http')) {
        const ext = await extractFromUrl(link);
        if (ext.text && ext.text.length > fullDetails.length) {
          fullDetails = ext.text;
        }
      }
      const ai = await callGemini(title, fullDetails, attempt);
      return res.status(200).json(ai);
    }

    if (action === 'image') {
      let kw = (searchQuery || '').trim();
      let promptForAi = (aiPrompt || '').trim();

      if (mode === 'ai_merge') {
        const mergedPrompt = await buildAiMergePrompt(title, summary, kw);
        return res.status(200).json({
          image: makeAiImageUrl(mergedPrompt),
          type: 'ai_merge',
          imageQuery: kw,
          aiPrompt: mergedPrompt
        });
      }

      if (!kw || (mode === 'ai' && !promptForAi)) {
        const extractedKw = await extractImageKeywords(title, summary);
        if (!kw) kw = extractedKw.imageQuery || title;
        if (!promptForAi) promptForAi = extractedKw.aiPrompt || kw;
      }

      if (mode === 'ai') {
        return res.status(200).json({
          image: makeAiImageUrl(promptForAi || kw || title),
          type: 'ai',
          imageQuery: kw,
          aiPrompt: promptForAi
        });
      }

      const photos = await searchVerifiedRealPhotos(kw);

      if (mode === 'auto' && link && link.startsWith('http')) {
        const ext = await extractFromUrl(link);
        if (ext.image) {
          photos.unshift({ url: ext.image, label: 'Article' });
        }
      }

      return res.status(200).json({
        image: photos[0]?.url || '',
        photos,
        type: photos.length ? 'real' : 'none',
        imageQuery: kw,
        aiPrompt: promptForAi
      });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
