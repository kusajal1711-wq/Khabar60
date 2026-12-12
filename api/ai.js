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

      const prompt = `You are a senior Indian news editor for Khabar60.
Write a COMPLETE, detailed news report in BOTH Hindi and English based on the article below.
Rules:
- Each report MUST be 220 to 280 words long with full details (Who, What, Where, When, Why, key quotes/numbers).
- Never end with clickbait like "आइए जानते हैं" or "read more". Give the actual complete news.
- NEVER use hashtags (#).
- Do NOT use double quotes (") inside the text values (use single quotes if needed).
- Also write a punchy 2-line headline for an X graphic card (max 38 chars per line).
- Return ONLY valid JSON:
{
  "hiTitle": "Hindi headline",
  "hiSummary": "Complete 220-280 word Hindi news report",
  "enTitle": "English headline",
  "enSummary": "Complete 220-280 word English news report",
  "xLine1": "Short line 1",
  "xLine2": "Short line 2"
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

      // 1. पहले असली न्यूज़ लिंक से og:image निकालें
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

      // 2. Gemini से खबर के 3-4 सटीक इंग्लिश कीवर्ड निकलवाएं (जैसे "Samsung Galaxy S27 Ultra" या "Imran Masood Congress")
      let searchQuery = title;
      try {
        const kRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `Extract 3 to 5 exact English search keywords (person name, brand, product, or place) to find a real news photo for this headline. Return ONLY the keywords, nothing else.\nHeadline: ${title}`
                }]
              }]
            })
          }
        );
        const kData = await kRes.json();
        const kw = kData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (kw) searchQuery = kw + ' news india';
      } catch (e) {}

      // 3. इन सटीक इंग्लिश कीवर्ड से इंडियन न्यूज़ फोटो लाएं (फालतू साइट्स ब्लॉक करके)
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

      return res.status(404).json({ error: 'Is khabar ki sahi photo nahi mili.' });
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
