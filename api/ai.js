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
        .slice(0, 4)
        .join(' ');

      result.title = ogTitle;
      result.text = `${ogTitle}. ${ogDesc} ${paras}`.trim().slice(0, 1400);
      if (ogImg && ogImg.startsWith('http')) result.image = ogImg;
    }
  } catch {}

  return result;
}

function isGoodPhotoUrl(u) {
  if (!u || !u.startsWith('http')) return false;
  if (/\.svg(\?|$)|\.gif(\?|$)|shutterstock|gettyimages|alamy|istockphoto|dreamstime|123rf|depositphotos|vecteezy|freepik|favicon|sprite|placeholder|blank|1x1|googleusercontent\.com\/news/i.test(u)) {
    return false;
  }
  return true;
}

// 🔍 1. DuckDuckGo Real Image Search (सटीक कीवर्ड के लिए असली हाई-क्वालिटी फोटो)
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
      3500,
      {
        'Referer': 'https://duckduckgo.com/',
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      }
    );
    if (!jsonText) return found;
    const data = JSON.parse(jsonText);
    for (const r of (data.results || [])) {
      const img = r.image || r.thumbnail;
      if (isGoodPhotoUrl(img) && (r.width || 600) >= 400) {
        found.push({ url: img, label: 'Web' });
        if (found.length >= 6) break;
      }
    }
  } catch {}
  return found;
}

// 🔍 2. Bing News RSS → असली न्यूज़ आर्टिकल्स की High-Res og:image
async function searchNewsArticlePhotos(query) {
  const found = [];
  try {
    const xml = await fetchTextSafe(
      `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&mkt=en-IN`,
      3000
    );
    if (!xml) return found;

    const blocks = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(m => m[1]).slice(0, 4);
    const articleUrls = [];
    const fallbackThumbs = [];

    for (const b of blocks) {
      const linkMatch = b.match(/<link>([^<]+)<\/link>/i);
      if (linkMatch) {
        const rawLink = decodeHtml(linkMatch[1]);
        const realUrlMatch = rawLink.match(/[?&]url=([^&]+)/i);
        if (realUrlMatch) {
          articleUrls.push(decodeURIComponent(realUrlMatch[1]));
        }
      }
      const thumbMatch = b.match(/<News:Image>([^<]+)<\/News:Image>/i);
      if (thumbMatch) {
        let tUrl = decodeHtml(thumbMatch[1]);
        if (tUrl.includes('bing.com/th?id=')) {
          tUrl = tUrl.replace(/&w=\d+/g, '').replace(/&h=\d+/g, '') + '&w=1000&h=600&c=7&rs=1&p=0';
        }
        if (isGoodPhotoUrl(tUrl)) fallbackThumbs.push({ url: tUrl, label: 'News' });
      }
    }

    // टॉप 3 न्यूज़ आर्टिकल्स से असली हाई-रेज़ फोटो निकालें
    const ogResults = await Promise.allSettled(
      articleUrls.slice(0, 3).map(async u => {
        const html = await fetchTextSafe(u, 2500);
        if (!html) return '';
        const og = getMeta(html, 'og:image') || getMeta(html, 'twitter:image');
        return isGoodPhotoUrl(og) ? og : '';
      })
    );

    for (const r of ogResults) {
      if (r.status === 'fulfilled' && r.value) {
        found.push({ url: r.value, label: 'News' });
      }
    }
    for (const ft of fallbackThumbs) {
      if (found.length < 4) found.push(ft);
    }
  } catch {}
  return found;
}

// 🔍 3. Wikipedia (केवल बैकअप — किसी नेता/खिलाड़ी/कंपनी के लिए)
async function searchWikiPhotos(query) {
  const found = [];
  try {
    const jsonText = await fetchTextSafe(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&prop=pageimages&pithumbsize=1000&format=json`,
      2500,
      { 'User-Agent': 'BharatSnapNewsBot/1.0' }
    );
    if (!jsonText) return found;
    const data = JSON.parse(jsonText);
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
    for (const p of pages) {
      if (p?.thumbnail?.source && isGoodPhotoUrl(p.thumbnail.source)) {
        found.push({ url: p.thumbnail.source, label: 'Wiki' });
      }
    }
  } catch {}
  return found;
}

async function searchVerifiedRealPhotos(query) {
  const cleanQ = (query || '').replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleanQ) return [];

  const [ddgRes, newsRes] = await Promise.allSettled([
    searchDuckDuckGoImages(cleanQ),
    searchNewsArticlePhotos(cleanQ)
  ]);

  const photos = [];
  const addList = list => {
    for (const item of list) {
      if (item && item.url && !photos.some(p => p.url === item.url)) {
        photos.push(item);
      }
    }
  };

  if (newsRes.status === 'fulfilled') addList(newsRes.value);
  if (ddgRes.status === 'fulfilled') addList(ddgRes.value);

  if (photos.length < 3) {
    const wiki = await searchWikiPhotos(cleanQ);
    addList(wiki);
  }

  return photos.slice(0, 8);
}

function makeAiImageUrl(promptText) {
  const clean = (promptText || 'breaking news editorial photo India')
    .replace(/[^\w\s,.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  const q = encodeURIComponent(`${clean}, realistic editorial photojournalism, crisp lighting, no text, no watermark`);
  return `https://image.pollinations.ai/prompt/${q}?width=1280&height=720&nologo=true&seed=${Date.now() % 99999}`;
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

async function runGeminiJson(prompt) {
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
        generationConfig: { responseMimeType: 'application/json', temperature: 0.3 }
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

async function callGemini(title, summary) {
  const prompt = `You are the editor of BharatSnap, a fast, sharp Indian news brand on X (Twitter).
Given the news below (even if the source news is in English), return ONLY valid JSON with these 8 keys:
{
  "hiSummary": "230 to 255 characters punchy Hindi (Devanagari) X post. Conversational, sharp, factual, NO agency phrasing like 'रिपोर्ट के मुताबिक' or 'सूत्रों के अनुसार', NO hashtags, NO clickbait.",
  "enSummary": "230 to 255 characters punchy English X post. Sharp, factual, conversational, NO hashtags, NO clickbait.",
  "hiLine1": "Short bold HINDI (Devanagari ONLY) card headline line 1 (max 26 chars). NEVER use English here.",
  "hiLine2": "Short bold HINDI (Devanagari ONLY) card headline line 2 (max 26 chars). NEVER use English here.",
  "enLine1": "Short bold English card headline line 1 (max 26 chars)",
  "enLine2": "Short bold English card headline line 2 (max 26 chars)",
  "imageQuery": "2 to 4 exact English keywords of the main person (politician, founder, cricketer, actor), company, or event named in the news for finding a real news photo (e.g. 'Ritesh Agarwal OYO', 'Narendra Modi', 'Virat Kohli India'). Never add generic words like 'logo' or 'building' unless needed.",
  "aiPrompt": "Short vivid English photojournalism scene description (12 to 20 words) capturing this news without text or logos."
}

News Title: ${title}
News Details: ${summary || title}`;

  const data = await runGeminiJson(prompt);
  // डिफ़ॉल्ट xLine1/xLine2 हमेशा हिंदी में रहें
  data.xLine1 = data.hiLine1 || data.enLine1 || '';
  data.xLine2 = data.hiLine2 || data.enLine2 || '';
  return data;
}

async function extractImageKeywords(title, summary) {
  try {
    const prompt = `Extract exact English search keywords for finding a REAL news photograph of the main person, company, team, or event in this news.
Return ONLY valid JSON:
{
  "imageQuery": "2 to 4 exact English keywords (e.g. 'Ritesh Agarwal OYO', 'Yogi Adityanath', 'Rohit Sharma cricket'). Short and exact English, no generic filler words.",
  "aiPrompt": "12 to 20 words realistic English photojournalism scene depicting this exact news topic, no text."
}

News Title: ${title}
News Details: ${summary || title}`;

    const data = await runGeminiJson(prompt);
    return {
      imageQuery: (data.imageQuery || '').trim(),
      aiPrompt: (data.aiPrompt || '').trim()
    };
  } catch {
    return { imageQuery: title.slice(0, 50), aiPrompt: title.slice(0, 120) };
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
    aiPrompt = ''
  } = req.body || {};

  try {
    if (action === 'from_url') {
      if (!url) return res.status(400).json({ error: 'Link daalein' });
      const extracted = await extractFromUrl(url);
      if (!extracted.text && !extracted.title) {
        return res.status(400).json({ error: 'Is link se news read nahi ho paayi (site ne block kiya hai).' });
      }
      const ai = await callGemini(extracted.title || extracted.text.slice(0, 120), extracted.text);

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
      const ai = await callGemini(title, summary);
      return res.status(200).json(ai);
    }

    if (action === 'image') {
      let kw = (searchQuery || '').trim();
      let promptForAi = (aiPrompt || '').trim();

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
          photos.unshift({ url: ext.image, label: 'Agency' });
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
