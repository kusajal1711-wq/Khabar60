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

  const { action, title = '', summary = '' } = req.body || {};

  try {
    if (action === 'summarize') {
      const prompt = `You are a professional Indian news editor for Khabar60.
Rewrite the following news into a COMPLETE, crystal-clear brief in BOTH Hindi and English.
Rules:
- Each summary must be 65 to 90 words long and fully explain Who, What, Where, and Why (no cliffhangers, no "..." cutoffs).
- NEVER use any hashtags (#).
- Also create a punchy 2-line headline for an X (Twitter) graphic card (max 38 characters per line).
- Return ONLY valid JSON with these exact keys:
{
  "hiTitle": "Hindi headline",
  "hiSummary": "Complete 65-90 word Hindi summary",
  "enTitle": "English headline",
  "enSummary": "Complete 65-90 word English summary",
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
      const imgPrompt = `Clean, realistic editorial photojournalism image representing this news story: ${title}. High contrast, sharp focus, dramatic lighting, NO text, NO words, NO logos, NO watermarks.`;

      // Try Gemini Imagen 4
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instances: [{ prompt: imgPrompt }],
              parameters: { sampleCount: 1, aspectRatio: '16:9' }
            })
          }
        );
        const data = await response.json();
        const b64 = data.predictions?.[0]?.bytesBase64Encoded;
        if (b64) {
          return res.status(200).json({ image: `data:image/jpeg;base64,${b64}` });
        }
      } catch (e) {}

      // Fallback: Free AI Image Generator (always works without billing)
      const encoded = encodeURIComponent(`editorial news photojournalism, ${title}, realistic, high contrast, no text, no watermark`);
      const fallbackUrl = `https://image.pollinations.ai/prompt/${encoded}?width=1280&height=720&nologo=true`;
      return res.status(200).json({ image: fallbackUrl });
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
