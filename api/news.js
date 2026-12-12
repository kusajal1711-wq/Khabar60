const FEEDS = [
  // National & Viral (Hindi + English)
  { url: 'https://feeds.feedburner.com/ndtvkhabar-latest', cat: 'National', lang: 'HI', source: 'NDTV' },
  { url: 'https://www.aajtak.in/rssfeeds/?id=home', cat: 'National', lang: 'HI', source: 'Aaj Tak' },
  { url: 'https://indianexpress.com/feed/', cat: 'National', lang: 'EN', source: 'Indian Express' },
  { url: 'https://news.google.com/rss/search?q=viral+trending+india&hl=hi&gl=IN&ceid=IN:hi', cat: 'Viral', lang: 'HI', source: 'Viral Desk' },
  { url: 'https://news.google.com/rss/search?q=viral+trending+india&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Viral', lang: 'EN', source: 'Viral Desk' },

  // YouTube Channels (Lallantop, Indian Express, News Pinch, NDTV)
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCx8Z14PpntdaxCt2hakbQLQ', cat: 'YouTube', lang: 'HI', source: 'The Lallantop' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCJEDFSxHHOW1PpBccdSxOTA', cat: 'YouTube', lang: 'EN', source: 'Indian Express' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC9CYT9gSNLevX5ey2_6CK0Q', cat: 'YouTube', lang: 'HI', source: 'NDTV India' },
  { url: 'https://news.google.com/rss/search?q=%22News+Pinch%22+OR+%22The+Lallantop%22&hl=hi&gl=IN&ceid=IN:hi', cat: 'YouTube', lang: 'HI', source: 'News Pinch / Lallantop' },

  // Sports (ESPNcricinfo, Cricbuzz, Indian Express Sports)
  { url: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml', cat: 'Sports', lang: 'EN', source: 'ESPNcricinfo' },
  { url: 'https://news.google.com/rss/search?q=site:cricbuzz.com+cricket&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Sports', lang: 'EN', source: 'Cricbuzz' },
  { url: 'https://indianexpress.com/section/sports/feed/', cat: 'Sports', lang: 'EN', source: 'Indian Express Sports' },
  { url: 'https://news.google.com/rss/search?q=cricket+IPL+BCCI+india&hl=hi&gl=IN&ceid=IN:hi', cat: 'Sports', lang: 'HI', source: 'Sports Desk' },

  // Tech, Business, Entertainment
  { url: 'https://indianexpress.com/section/technology/feed/', cat: 'Tech', lang: 'EN', source: 'Indian Express' },
  { url: 'https://indianexpress.com/section/business/feed/', cat: 'Business', lang: 'EN', source: 'Indian Express' },
  { url: 'https://indianexpress.com/section/entertainment/feed/', cat: 'Entertainment', lang: 'EN', source: 'Indian Express' },
  { url: 'https://news.google.com/rss/search?q=bollywood+entertainment+india&hl=hi&gl=IN&ceid=IN:hi', cat: 'Entertainment', lang: 'HI', source: 'Entertainment Desk' }
];

function decodeHtml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanAgencyFromText(text = '') {
  return text
    .replace(/\s*[\|\-–—]\s*(NDTV.*|Aaj Tak.*|The Lallantop.*|Lallantop.*|Indian Express.*|ESPNcricinfo.*|Cricbuzz.*|News Pinch.*|ANI.*|PTI.*|ABP.*|Zee News.*|News18.*)$/i, '')
    .replace(/\b(NDTV India|NDTV|Aaj Tak|The Lallantop|Indian Express|News Pinch|ANI|PTI)\b\s*[:\|-]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(xml, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = xml.match(re);
  return m ? m[1] : '';
}

function extractImage(block) {
  const patterns = [
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<media:content[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];
  for (const p of patterns) {
    const m = block.match(p);
    if (m && m[1] && m[1].startsWith('http')) return m[1];
  }
  return '';
}

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Khabar60/1.0)' }
    });
    clearTimeout(timer);
    const xml = await res.text();
    const isAtom = xml.includes('<entry>');
    const blocks = isAtom
      ? [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].map(m => m[1])
      : [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(m => m[1]);

    return blocks.slice(0, 8).map((block, idx) => {
      const rawTitle = decodeHtml(extractTag(block, 'title'));
      const title = cleanAgencyFromText(rawTitle);
      let link = '';
      if (isAtom) {
        const lm = block.match(/<link[^>]+href=["']([^"']+)["']/i);
        link = lm ? lm[1] : '';
      } else {
        link = decodeHtml(extractTag(block, 'link'));
      }
      const rawDesc = decodeHtml(extractTag(block, 'description') || extractTag(block, 'media:description') || extractTag(block, 'summary'));
      const summary = cleanAgencyFromText(rawDesc).slice(0, 220) || title;
      const pubDateStr = extractTag(block, 'pubDate') || extractTag(block, 'published') || extractTag(block, 'updated');
      const pubTime = pubDateStr ? new Date(pubDateStr).getTime() || Date.now() : Date.now();
      const image = extractImage(block);

      return {
        id: `${feed.cat}-${feed.source.replace(/\W/g, '')}-${idx}-${pubTime}`,
        title,
        summary,
        link,
        image,
        cat: feed.cat,
        lang: feed.lang,
        source: feed.source,
        pubTime
      };
    }).filter(item => item.title && item.link);
  } catch (e) {
    clearTimeout(timer);
    return [];
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');

  try {
    const results = await Promise.allSettled(FEEDS.map(fetchFeed));
    const items = [];
    const seen = new Set();

    for (const r of results) {
      if (r.status === 'fulfilled') {
        for (const item of r.value) {
          const key = item.title.toLowerCase().slice(0, 45);
          if (!seen.has(key)) {
            seen.add(key);
            items.push(item);
          }
        }
      }
    }

    items.sort((a, b) => b.pubTime - a.pubTime);
    return res.status(200).json({ items: items.slice(0, 100) });
  } catch (err) {
    return res.status(500).json({ error: err.message, items: [] });
  }
}
