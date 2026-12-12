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

  // 1. X / Twitter पोस्ट लिंक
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

    // Fallback: Twitter oEmbed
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

  // 2. YouTube वीडियो लिंक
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

  // 3. कोई भी न्यूज़ वेबसाइट लिंक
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

      // आर्टिकल के पहले 4 पैराग्राफ निकालें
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

async function callGemini(title, summary) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY missing in Vercel Environment Variables');

  const prompt = `You are the editor of BharatSnap, a fast, sharp, non-traditional Indian news brand on X (Twitter).
Given the news below, return ONLY valid JSON with these 4 keys:
{
  "hiSummary": "230 to 255 characters punchy Hindi X post. Conversational, sharp, factual, NO agency phrasing like 'रिपोर्ट के मुताबिक' or 'सूत्रों के अनुसार', NO hashtags, NO clickbait.",
  "enSummary": "230 to 255 characters punchy English X post. Sharp, factual, conversational, NO hashtags, NO clickbait.",
  "xLine1": "Short bold headline line 1 (max 28 chars, Hindi or English matching main topic)",
  "xLine2": "Short bold headline line 2 (max 28 chars)"
}

News Title: ${title}
News Details: ${summary || title}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.4 }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API Error (${res.status}): ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  // Image CORS Proxy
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

  const { action, title = '', summary = '', link = '', url = '' } = req.body || {};

  try {
    // ⚡ नया Action: किसी भी X / YouTube / News लिंक से पूरा कार्ड बनाना
    if (action === 'from_url') {
      if (!url) return res.status(400).json({ error: 'Link daalein' });
      const extracted = await extractFromUrl(url);
      if (!extracted.text && !extracted.title) {
        return res.status(400).json({ error: 'Is link se news read nahi ho paayi (site ne block kiya hai).' });
      }
      const ai = await callGemini(extracted.title || extracted.text.slice(0, 120), extracted.text);
      return res.status(200).json({
        ...ai,
        image: extracted.image || '',
        source: extracted.source || '',
        extractedTitle: extracted.title || ''
      });
    }

    if (action === 'summarize') {
      const ai = await callGemini(title, summary);
      return res.status(200).json(ai);
    }

    if (action === 'image') {
      // पहले असली लिंक से og:image ढूंढें
      if (link && link.startsWith('http')) {
        const ext = await extractFromUrl(link);
        if (ext.image) return res.status(200).json({ image: ext.image });
      }
      // न मिले तो क्लीन AI एडिटोरियल फोटो
      const q = encodeURIComponent(`realistic editorial news photograph about ${title}, photojournalism style, dramatic lighting, no text, no watermark`);
      return res.status(200).json({
        image: `https://image.pollinations.ai/prompt/${q}?width=1280&height=720&nologo=true&seed=${Date.now() % 9999}`
      });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
