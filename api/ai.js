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

async function extractFromUrl(rawUrl) {
  const url = rawUrl.trim();
  const result = { title: '', text: '', image: '', source: '' };

  const xMatch = url.match(/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)/i);
  if (xMatch) {
    const [, user, tweetId] = xMatch;
    result.source = `@${user} (X)`;
    try {
      const fx = await fetch(`https://api.fxtwitter.com/${user}/status/${tweetId}`, {
        headers: { 'User-Agent': 'BharatSnapBot/1.0' }
      });
      if (fx.ok) {
        const data = await fx.json();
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
      const oe = await fetch(`https://publish.twitter.com/oembed?url=${encodeURIComponent(url)}`);
      if (oe.ok) {
        const d = await oe.json();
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
      const oe = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vid}&format=json`);
      if (oe.ok) {
        const d = await oe.json();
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
    const res = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
      }
    });
    if (res.ok) {
      const html = await res.text();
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
  if (/gstatic\.com|googleusercontent\.com\/news|shutterstock|gettyimages|alamy|istockphoto|dreamstime|123rf|depositphotos|vecteezy|freepik|logo|favicon|sprite|avatar|emoji|\.svg|1x1|pixel|blank|ytimg\.com\/vi\/default/i.test(u)) {
    return false;
  }
  return true;
}

// 🔍 सटीक कीवर्ड्स से Google + Bing पर असली न्यूज़ फोटो ढूंढना
async function searchRealPhotos(query) {
  const cleanQ = (query || '').replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleanQ) return [];

  const found = [];
  const add = url => {
    const clean = (url || '').replace(/\\u003d/g, '=').replace(/\\u0026/g, '&').replace(/&amp;/g, '&').trim();
    if (isGoodPhotoUrl(clean) && !found.includes(clean)) found.push(clean);
  };

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    'Accept-Language': 'en-IN,en;q=0.9'
  };

  await Promise.allSettled([
    // 1. Google Images Search
    (async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(`https://www.google.com/search?tbm=isch&hl=en&gl=IN&q=${encodeURIComponent(cleanQ)}`, {
          headers,
          signal: ctrl.signal
        });
        clearTimeout(t);
        if (!res.ok) return;
        const html = await res.text();
        const matches = html.matchAll(/\["(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp)(?:\?[^"]*)?)",\s*(\d+),\s*(\d+)\]/gi);
        for (const m of matches) {
          const w = parseInt(m[3] || '0', 10);
          if (w >= 400 || w === 0) add(m[1]);
          if (found.length >= 8) break;
        }
      } catch {
        clearTimeout(t);
      }
    })(),

    // 2. Bing Images Search (Large + Wide Editorial Photos)
    (async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(`https://www.bing.com/images/search?q=${encodeURIComponent(cleanQ)}&qft=+filterui:imagesize-large+filterui:aspect-wide`, {
          headers,
          signal: ctrl.signal
        });
        clearTimeout(t);
        if (!res.ok) return;
        const html = await res.text();
        const matches = html.matchAll(/murl&quot;:&quot;(https?:\/\/[^&]+)&quot;/gi);
        for (const m of matches) {
          add(m[1]);
          if (found.length >= 12) break;
        }
      } catch {
        clearTimeout(t);
      }
    })()
  ]);

  return found;
}

function makeAiImageUrl(promptText) {
  const clean = (promptText || 'breaking news editorial photo India')
    .replace(/[^\w\s,.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  const q = encodeURIComponent(`${clean}, realistic editorial photojournalism, crisp lighting, no text, no watermark, no logo`);
  return `https://image.pollinations.ai/prompt/${q}?width=1280&height=720&nologo=true&seed=${Date.now() % 99999}`;
}

async function getAvailableModels(apiKey) {
  const candidates = [];
  if (cachedModel) candidates.push(cachedModel);

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    if (res.ok) {
      const data = await res.json();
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
  "imageQuery": "3 to 5 exact English Google Image search keywords focused ONLY on the main person, politician, cricketer/athlete, team, organization, city, or event named in the news (e.g. 'Narendra Modi rally Uttar Pradesh', 'Virat Kohli India cricket', 'ISRO rocket launch'). Always in English.",
  "aiPrompt": "Short vivid English photojournalism scene description (12 to 20 words) capturing the exact subject, setting, and mood of this news without any text or logos."
}

News Title: ${title}
News Details: ${summary || title}`;

  return await runGeminiJson(prompt);
}

// 🎯 अलग से सिर्फ़ फोटो के सटीक कीवर्ड और AI प्रॉम्प्ट निकालना
async function extractImageKeywords(title, summary) {
  try {
    const prompt = `Extract exact visual search keywords from this news for finding a real news photograph on Google Images and generating an editorial AI photo.
Return ONLY valid JSON:
{
  "imageQuery": "3 to 5 exact English keywords focusing on the specific person (politician, sports player, actor), party, team, company, place, or event in the news (e.g. 'Yogi Adityanath BJP rally', 'Rohit Sharma Indian cricket team', 'Supreme Court of India building'). MUST be in English, no filler words.",
  "aiPrompt": "12 to 20 words realistic English photojournalism scene depicting this exact news topic, setting, and key visual subject, no text."
}

News Title: ${title}
News Details: ${summary || title}`;

    const data = await runGeminiJson(prompt);
    return {
      imageQuery: (data.imageQuery || '').trim(),
      aiPrompt: (data.aiPrompt || '').trim()
    };
  } catch {
    return { imageQuery: title.slice(0, 60), aiPrompt: title.slice(0, 120) };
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
        headers: { 'User-Agent': 'Mozilla/5.0' }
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
    offset = 0,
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

      // 1. पहले लिंक की अपनी फोटो → 2. न मिले तो AI के निकाले सटीक कीवर्ड्स से Google रियल फोटो
      let finalImg = extracted.image || '';
      if (!finalImg) {
        const kw = ai.imageQuery || extracted.title || ai.xLine1 || '';
        const realImgs = await searchRealPhotos(kw);
        if (realImgs.length) finalImg = realImgs[0];
      }

      return res.status(200).json({
        ...ai,
        image: finalImg,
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

      // अगर सटीक कीवर्ड/प्रॉम्प्ट नहीं मिला है तो Gemini से तुरंत निकालें
      if ((mode === 'search' && !kw) || (mode === 'ai' && !promptForAi) || (mode === 'auto' && !kw)) {
        const extractedKw = await extractImageKeywords(title, summary);
        if (!kw) kw = extractedKw.imageQuery || title;
        if (!promptForAi) promptForAi = extractedKw.aiPrompt || kw;
      }

      // 1. AI Photo मोड (सटीक English सीन प्रॉम्प्ट के साथ)
      if (mode === 'ai') {
        return res.status(200).json({
          image: makeAiImageUrl(promptForAi || kw || title),
          type: 'ai',
          imageQuery: kw,
          aiPrompt: promptForAi
        });
      }

      // 2. Google Real Photo Search मोड (सटीक नाम और की-पॉइंट्स के साथ)
      if (mode === 'search') {
        const photos = await searchRealPhotos(kw);
        if (photos.length) {
          const picked = photos[offset % photos.length];
          return res.status(200).json({
            image: picked,
            type: 'google',
            total: photos.length,
            imageQuery: kw,
            aiPrompt: promptForAi
          });
        }
        return res.status(200).json({
          image: makeAiImageUrl(promptForAi || kw),
          type: 'ai_fallback',
          imageQuery: kw,
          aiPrompt: promptForAi
        });
      }

      // 3. Auto मोड: एजेंसी लिंक की फोटो → सटीक कीवर्ड से Google रियल फोटो → AI फोटो
      if (link && link.startsWith('http')) {
        const ext = await extractFromUrl(link);
        if (ext.image) {
          return res.status(200).json({
            image: ext.image,
            type: 'agency',
            imageQuery: kw,
            aiPrompt: promptForAi
          });
        }
      }

      const photos = await searchRealPhotos(kw);
      if (photos.length) {
        return res.status(200).json({
          image: photos[0],
          type: 'google',
          imageQuery: kw,
          aiPrompt: promptForAi
        });
      }

      return res.status(200).json({
        image: makeAiImageUrl(promptForAi || kw),
        type: 'ai',
        imageQuery: kw,
        aiPrompt: promptForAi
      });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
