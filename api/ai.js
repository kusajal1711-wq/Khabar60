function safeParseJSON(raw = '') {
  const cleaned = raw
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Invalid AI response');
  const jsonStr = cleaned.slice(start, end + 1).replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
  return JSON.parse(jsonStr);
}

async function fetchArticleText(url) {
  if (!url || url.includes('news.google.com') || url.includes('youtube.com')) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      redirect: 'follow'
    });
    clearTimeout(timer);
    const html = await res.text();
    const paragraphs = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(p => p.length > 40);
    return paragraphs.slice(0, 14).join(' ').slice(0, 3500);
  } catch (e) {
    return '';
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not set in Vercel' });
  }

  const { action, title = '', summary = '', link = '' } = req.body || {};

  try {
    if (action === 'summarize') {
      const fullArticle = await fetchArticleText(link);
      const contextText = fullArticle.length > 150 ? fullArticle : summary;

      const prompt = `You are a viral Indian social media storyteller for Khabar60 on X (Twitter).
Rewrite this story in BOTH Hindi and English in a fresh, sharp, conversational, and engaging style that hooks readers immediately.
STRICT Rules:
- DO NOT write like a boring traditional newspaper or TV news anchor. Make it punchy, relatable, and scroll-stopping!
- NEVER mention ANY news agency, TV channel, or website name (like NDTV, Aaj Tak, ANI, PTI, Lallantop, Indian Express, Cricbuzz, etc.) anywhere in the text or headline.
- Each summary MUST be strictly between 180 and 220 CHARACTERS (around 35-42 words) — NOT more than 225 characters!
- Deliver the complete key point clearly. Never use clickbait like "आइए जानते हैं".
- NEVER use hashtags (#).
- Do NOT use double quotes (") inside text values.
- Also write a catchy 2-line headline for a graphic card (max 36 chars per line, no agency names).
- Return ONLY valid JSON:
{
  "hiTitle": "Catchy Hindi headline",
  "hiSummary": "Engaging conversational Hindi post in 180-220 characters",
  "enTitle": "Catchy English headline",
  "enSummary": "Engaging conversational English post in 180-220 characters",
  "xLine1": "Punchy line 1",
  "xLine2": "Punchy line 2"
}

Title: ${title}
Article: ${contextText}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        }
      );

      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({ error: data.error?.message || 'Gemini API error' });
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return res.status(200).json(safeParseJSON(text));
    }

    if (action === 'image') {
      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      };

      if (link && !link.includes('news.google.com')) {
        try {
          const pageRes = await fetch(link, { headers, redirect: 'follow' });
          const html = await pageRes.text();
          const ogMatch =
            html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
            html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
          if (ogMatch && ogMatch[1] && ogMatch[1].startsWith('http') && !ogMatch[1].includes('logo')) {
            return res.status(200).json({ image: ogMatch[1] });
          }
        } catch (e) {}
      }

      let searchQuery = title;
      let aiPrompt = `Realistic editorial Indian news photojournalism about ${title}, high contrast, sharp focus, no text, no watermark`;
      try {
        const kRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `For this news headline, return ONLY valid JSON with 2 keys:
1. "keywords": 3 to 5 exact English search keywords including any person/celebrity/politician name and topic.
2. "prompt": A realistic 20-word English editorial photojournalism prompt clearly featuring the exact person(s) or subject mentioned in the headline, realistic photography, no text, no logos, no watermarks.

Headline: ${title}`
                }]
              }],
              generationConfig: { responseMimeType: 'application/json' }
            })
          }
        );
        const kData = await kRes.json();
        const parsed = safeParseJSON(kData.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
        if (parsed.keywords) searchQuery = parsed.keywords + ' news india';
        if (parsed.prompt) aiPrompt = `${parsed.prompt}, realistic press photography, sharp focus, no text, no watermark`;
      } catch (e) {}

      try {
        const q = encodeURIComponent(searchQuery);
        const searchRes = await fetch(
          `https://www.bing.com/images/search?q=${q}&mkt=en-IN&qft=+filterui:aspect-wide`,
          { headers }
        );
        const searchHtml = await searchRes.text();
        const matches = [...searchHtml.matchAll(/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/gi)];
        const blocked = ['calendar-365', 'dribbble', 'behance', 'pinterest', 'istockphoto', 'shutterstock', 'alamy', 'dreamstime'];
        for (const m of matches) {
          const url = m[1];
          if (!blocked.some(b => url.toLowerCase().includes(b))) {
            return res.status(200).json({ image: url });
          }
        }
      } catch (e) {}

      try {
        const imgRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instances: [{ prompt: aiPrompt }],
              parameters: { sampleCount: 1, aspectRatio: '16:9' }
            })
          }
        );
        const imgData = await imgRes.json();
        const b64 = imgData.predictions?.[0]?.bytesBase64Encoded;
        if (b64) {
          return res.status(200).json({ image: `data:image/jpeg;base64,${b64}` });
        }
      } catch (e) {}

      const encoded = encodeURIComponent(aiPrompt);
      const fallbackUrl = `https://image.pollinations.ai/prompt/${encoded}?width=1280&height=720&nologo=true&seed=${Date.now() % 10000}`;
      return res.status(200).json({ image: fallbackUrl });
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
