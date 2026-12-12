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
      const prompt = `You are a professional Indian news editor for Khabar60.
Rewrite the following news into a COMPLETE, crystal-clear brief in BOTH Hindi and English.
Rules:
- Each summary must be 60 to 80 words long and fully explain Who, What, Where, and Why (no cliffhangers, no "..." cutoffs).
- NEVER use any hashtags (#).
- Also create a punchy 2-line headline for an X (Twitter) graphic card (max 38 characters per line).
- Return ONLY valid JSON with these exact keys:
{
  "hiTitle": "Hindi headline",
  "hiSummary": "Complete 60-80 word Hindi summary",
  "enTitle": "English headline",
  "enSummary": "Complete 60-80 word English summary",
  "xLine1": "Short punchy line 1",
  "xLine2": "Short punchy line 2"
}

News Title: ${title}
News Details: ${summary}`;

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
      return res.status(200).json(JSON.parse(text));
    }

    if (action === 'image') {
      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      };

      // 1. पहले असली न्यूज़ वेबसाइट से सीधी फोटो (og:image) निकालें
      if (link && !link.includes('news.google.com')) {
        try {
          const pageRes = await fetch(link, { headers, redirect: 'follow' });
          const html = await pageRes.text();
          const ogMatch =
            html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
            html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
          if (ogMatch && ogMatch[1] && ogMatch[1].startsWith('http')) {
            return res.status(200).json({ image: ogMatch[1] });
          }
        } catch (e) {}
      }

      // 2. अगर न्यूज़ लिंक से फोटो न मिले, तो ऐप खुद सर्च करके असली फोटो ले आए
      try {
        const q = encodeURIComponent(title.slice(0, 80));
        const searchRes = await fetch(
          `https://www.bing.com/images/search?q=${q}&qft=+filterui:aspect-wide`,
          { headers }
        );
        const searchHtml = await searchRes.text();
        const murlMatch = searchHtml.match(/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/i);
        if (murlMatch && murlMatch[1]) {
          return res.status(200).json({ image: murlMatch[1] });
        }
      } catch (e) {}

      return res.status(404).json({ error: 'Is khabar ki photo nahi mili.' });
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
