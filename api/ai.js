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
        'User-Agent': 'BharatSnapNewsBot/1.0 (https://bharatsnap.vercel.app)',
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
      const fxText = await fetchTextSafe(`https://api.fxtwitter.com/${user}/status/${tweetId}`, 4000);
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
    const html = await fetchTextSafe(url, 4000, {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
    });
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
  if (/\.svg(\?|$)|\.gif(\?|$)|favicon|logo|sprite|icon|placeholder|blank|1x1/i.test(u)) return false;
  return true;
}

// 🔍 100% Verified Real Photo Search (Bing News RSS + Wikipedia + Wikimedia Commons — कभी ब्लॉक नहीं होते)
async function searchVerifiedRealPhotos(query) {
  const cleanQ = (query || '').replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleanQ) return [];

  const photos = [];
  const add = (url, label) => {
    const clean = (url || '').replace(/&amp;/g, '&').trim();
    if (isGoodPhotoUrl(clean) && !photos.some(p => p.url === clean)) {
      photos.push({ url: clean, label });
    }
  };

  await Promise.allSettled([
    // 1. Bing News RSS — ताज़ा खबरों की असली न्यूज़ फोटो
    (async () => {
      const xml = await fetchTextSafe(
        `https://www.bing.com/news/search?q=${encodeURIComponent(cleanQ)}&format=rss&mkt=en-IN`,
        3500,
        { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
      );
      if (!xml) return;
      const matches = xml.matchAll(/<News:Image>([^<]+)<\/News:Image>/gi);
      let count = 0;
      for (const m of matches) {
        let imgUrl = m[1].replace(/&amp;/g, '&').trim();
        if (imgUrl.includes('bing.com/th?id=')) {
          imgUrl = imgUrl.replace(/&w=\d+/g, '').replace(/&h=\d+/g, '') + '&w=1000&h=600&c=7&rs=1&p=0';
        }
        add(imgUrl, 'News');
        if (++count >= 4) break;
      }
    })(),

    // 2. Wikipedia Official API — नेताओं, क्रिकेटरों, जगहों और कंपनियों की सटीक असली फोटो
    (async () => {
      const jsonText = await fetchTextSafe(
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrlimit=4&prop=pageimages&pithumbsize=1000&format=json`,
        3500
      );
      if (!jsonText) return;
      const data = JSON.parse(jsonText);
      const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
      for (const p of pages) {
        if (p?.thumbnail?.source) add(p.thumbnail.source, 'Wiki');
      }
    })(),

    // 3. Wikimedia Commons Official API — रियल एडिटोरियल और इवेंट फोटो
    (async () => {
      const jsonText = await fetchTextSafe(
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(cleanQ)}&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=1000&format=json`,
        3500
      );
      if (!jsonText) return;
      const data = JSON.parse(jsonText);
      const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
      for (const p of pages) {
        const info = p?.imageinfo?.[0];
        if (info && /^image\/(jpeg|jpg|png|webp)$/i.test(info.mime || '')) {
          add(info.thumburl || info.url, 'Commons');
        }
      }
    })()
  ]);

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
Given the news below, return ONLY valid JSON with these 6 keys:
{
  "hiSummary": "230 to 255 characters punchy Hindi X post. Conversational, sharp, factual, NO agency phrasing like 'रिपोर्ट के मुताबिक' or 'सूत्रों के अनुसार', NO hashtags, NO clickbait.",
  "enSummary": "230 to 255 characters punchy English X post. Sharp, factual, conversational, NO hashtags, NO clickbait.",
  "xLine1": "Short bold headline line 1 (max 28 chars, Hindi or English matching main topic)",
  "xLine2": "Short bold headline line 2 (max 28 chars)",
  "imageQuery": "2 to 4 exact English keywords of the main person (politician, cricketer, celebrity), organization, team, or place in this news (e.g. 'Narendra Modi', 'Virat Kohli', 'ISRO rocket', 'Supreme Court of India'). Always in English.",
  "aiPrompt": "Short vivid English photojournalism scene description (12 to 20 words) capturing this news without text or logos."
}

News Title: ${title}
News Details: ${summary || title}`;

  return await runGeminiJson(prompt);
}

async function extractImageKeywords(title, summary) {
  try {
    const prompt = `Extract exact English search keywords for finding a REAL photograph of the main subject in this news.
Return ONLY valid JSON:
{
  "imageQuery": "2 to 4 exact English keywords of the main person, politician, sports player, team, company, city, or landmark in the news (e.g. 'Yogi Adityanath', 'Rohit Sharma cricket', 'Indian Parliament'). MUST be short and exact English.",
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
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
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

      // 🔍 Real Photo Search (कभी चुपचाप AI फोटो नहीं देगा)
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
