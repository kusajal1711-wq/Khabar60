import crypto from 'crypto';

const FEEDS = [
  // ⚡ Real-Time Breaking Multi-Source (ANI, PTI, Bhaskar, Amar Ujala, Hindustan, TOI, HT, Express, AajTak)
  { url: 'https://news.google.com/rss/search?q=(भारत+OR+ब्रेकिंग+OR+सरकार+OR+भाजपा+OR+कांग्रेस)+when:2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'India Desk' },
  { url: 'https://news.google.com/rss/search?q=(India+OR+ANI+OR+PTI+OR+Breaking)+when:2h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'India Desk' },

  // 🔥 Viral & X Trending (Last 4 hours)
  { url: 'https://news.google.com/rss/search?q=(viral+OR+trending+OR+"X+पर"+OR+"वायरल")+when:4h&hl=hi&gl=IN&ceid=IN:hi', cat: 'Viral', lang: 'HI', source: 'Viral Desk' },
  { url: 'https://news.google.com/rss/search?q=(viral+OR+trending+OR+"on+X")+India+when:4h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Viral', lang: 'EN', source: 'Viral Desk' },

  // 📰 Fast Direct Feeds (Vercel-Friendly)
  { url: 'https://feeds.bbci.co.uk/hindi/rss.xml', cat: 'National', lang: 'HI', source: 'BBC Hindi' },
  { url: 'https://www.aajtak.in/rssfeeds/?id=home', cat: 'National', lang: 'HI', source: 'Aaj Tak' },
  { url: 'https://navbharattimes.indiatimes.com/rssfeedsdefault.cms', cat: 'National', lang: 'HI', source: 'Navbharat Times' },
  { url: 'https://feeds.feedburner.com/ndtvkhabar-latest', cat: 'National', lang: 'HI', source: 'NDTV India' },
  { url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', cat: 'National', lang: 'EN', source: 'Times of India' },
  { url: 'https://indianexpress.com/section/india/feed/', cat: 'National', lang: 'EN', source: 'Indian Express' },
  { url: 'https://theprint.in/feed/', cat: 'National', lang: 'EN', source: 'ThePrint' },

  // 🌍 World
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', cat: 'World', lang: 'EN', source: 'BBC World' },
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', cat: 'World', lang: 'EN', source: 'Al Jazeera' },
  { url: 'https://news.google.com/rss/search?q=(Reuters+OR+World+OR+US+OR+China+OR+Pakistan)+when:3h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'World', lang: 'EN', source: 'World Desk' },

  // 🏏 Sports, 💻 Tech, 💼 Business, 🎬 Entertainment
  { url: 'https://news.google.com/rss/search?q=(cricket+OR+IPL+OR+BCCI+OR+"Team+India")+when:4h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Sports', lang: 'EN', source: 'Sports Desk' },
  { url: 'https://news.google.com/rss/search?q=(क्रिकेट+OR+आईपीएल+OR+"टीम+इंडिया")+when:4h&hl=hi&gl=IN&ceid=IN:hi', cat: 'Sports', lang: 'HI', source: 'Sports Desk' },
  { url: 'https://indianexpress.com/section/technology/feed/', cat: 'Tech', lang: 'EN', source: 'IE Tech' },
  { url: 'https://www.livemint.com/rss/markets', cat: 'Business', lang: 'EN', source: 'Livemint' },
  { url: 'https://news.google.com/rss/search?q=(बॉलीवुड+OR+फिल्म+OR+बॉक्स+ऑफिस)+when:6h&hl=hi&gl=IN&ceid=IN:hi', cat: 'Entertainment', lang: 'HI', source: 'Ent Desk' },

  // ▶️ YouTube Breaking Channels
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtFQDgA8J8_iiwc5-KoAQlg', cat: 'YouTube', lang: 'EN', source: 'ANI News YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCx8Z14PpntdaxCt2hakbQLQ', cat: 'YouTube', lang: 'HI', source: 'The Lallantop' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCt4t-jeY85JegMlZ-E5UWtA', cat: 'YouTube', lang: 'HI', source: 'Aaj Tak YT' }
];

function decodeHtml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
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

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? m[1].trim() : '';
}

function extractImage(block) {
  const patterns = [
    /<media:content[^>]+url=["']([^"']+)["']/i,
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];
  for (const p of patterns) {
    const m = block.match(p);
    if (m && m[1] && m[1].startsWith('http') && !m[1].includes('googleusercontent.com/news')) {
      return m[1].replace(/&amp;/g, '&');
    }
  }
  return '';
}

function parseFeed(xml, feed) {
  const items = [];
  const isAtom = xml.includes('<entry>');
  const blocks = isAtom
    ? [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].map(m => m[1])
    : [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(m => m[1]);

  const now = Date.now();
  const maxAgeMs = 18 * 60 * 60 * 1000;

  for (const block of blocks.slice(0, 8)) {
    let rawTitle = decodeHtml(extractTag(block, 'title'));
    if (!rawTitle || rawTitle.length < 12) continue;

    let link = '';
    if (isAtom) {
      const lm = block.match(/<link[^>]+href=["']([^"']+)["']/i);
      link = lm ? lm[1] : '';
    } else {
      link = decodeHtml(extractTag(block, 'link'));
    }
    if (!link) continue;

    let sourceName = feed.source;
    const srcTag = decodeHtml(extractTag(block, 'source'));
    if (srcTag) sourceName = srcTag;

    if (feed.url.includes('news.google.com') && rawTitle.includes(' - ')) {
      const parts = rawTitle.split(' - ');
      const last = parts.pop().trim();
      if (last.length < 35) {
        sourceName = last;
        rawTitle = parts.join(' - ').trim();
      }
    }

    const rawDate = extractTag(block, 'pubDate') || extractTag(block, 'published') || extractTag(block, 'updated');
    let pubTime = rawDate ? Date.parse(rawDate) : now;
    if (Number.isNaN(pubTime) || pubTime > now) pubTime = now;
    if (now - pubTime > maxAgeMs) continue;

    const rawDesc = extractTag(block, 'description') || extractTag(block, 'media:description') || '';
    let summary = decodeHtml(rawDesc);
    if (!summary || summary.length < 25 || summary.toLowerCase().includes(rawTitle.toLowerCase().slice(0, 25))) {
      summary = '';
    } else if (summary.length > 240) {
      summary = summary.slice(0, 237).trim() + '…';
    }

    let image = extractImage(block);
    if (isAtom && !image) {
      const vidMatch = link.match(/v=([a-zA-Z0-9_-]{11})/);
      if (vidMatch) image = `https://i.ytimg.com/vi/${vidMatch[1]}/hqdefault.jpg`;
    }

    const id = crypto.createHash('md5').update(`${link}|${rawTitle}`).digest('hex').slice(0, 14);

    items.push({
      id,
      title: rawTitle,
      summary,
      link,
      image,
      cat: feed.cat,
      lang: feed.lang,
      source: sourceName,
      pubTime
    });
  }

  return items;
}

// सख्त 3.5 सेकंड का हार्ड टाइमआउट (headers + body दोनों के लिए)
async function fetchOne(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*'
      }
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseFeed(xml, feed);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    const results = await Promise.allSettled(FEEDS.map(fetchOne));
    let all = [];
    for (const r of results) {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        all.push(...r.value);
      }
    }

    all.sort((a, b) => b.pubTime - a.pubTime);

    const seenTitle = new Set();
    const sourceCount = {};
    const balanced = [];

    for (const item of all) {
      const titleKey = item.title.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '').slice(0, 40);
      if (seenTitle.has(titleKey)) continue;

      const srcKey = (item.source || 'other').toLowerCase();
      sourceCount[srcKey] = (sourceCount[srcKey] || 0) + 1;
      if (sourceCount[srcKey] > 3) continue;

      seenTitle.add(titleKey);
      balanced.push(item);
    }

    return res.status(200).json({
      updatedAt: Date.now(),
      count: balanced.length,
      items: balanced.slice(0, 75)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch news', items: [] });
  }
}
