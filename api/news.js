const FEEDS = [
  // 🔥 X Trending & Viral Radar (Last 2 hours — fastest)
  {
    url: 'https://news.google.com/rss/search?q=(viral+OR+trending+OR+"X+पर"+OR+"सोशल+मीडिया"+OR+"बड़ी+खबर")+when:2h&hl=hi&gl=IN&ceid=IN:hi',
    cat: 'Viral',
    lang: 'HI',
    source: 'X & Viral Desk'
  },
  {
    url: 'https://news.google.com/rss/search?q=(viral+OR+trending+OR+"on+X"+OR+"social+media")+India+when:2h&hl=en-IN&gl=IN&ceid=IN:en',
    cat: 'Viral',
    lang: 'EN',
    source: 'X & Viral Desk'
  },

  // ⚡ Breaking National — ANI / PTI / Top Channels (Last 1 hour)
  {
    url: 'https://news.google.com/rss/search?q=(ANI+OR+PTI+OR+ब्रेकिंग+OR+"बड़ी+खबर"+OR+भारत)+when:1h&hl=hi&gl=IN&ceid=IN:hi',
    cat: 'National',
    lang: 'HI',
    source: 'Breaking Desk'
  },
  {
    url: 'https://news.google.com/rss/search?q=(ANI+OR+PTI+OR+Breaking)+India+when:1h&hl=en-IN&gl=IN&ceid=IN:en',
    cat: 'National',
    lang: 'EN',
    source: 'Breaking Desk'
  },

  // 📡 Direct Fast News Feeds
  {
    url: 'https://feeds.feedburner.com/ndtvkhabar-latest',
    cat: 'National',
    lang: 'HI',
    source: 'NDTV India'
  },
  {
    url: 'https://feeds.feedburner.com/ndtvnews-latest',
    cat: 'National',
    lang: 'EN',
    source: 'NDTV'
  },
  {
    url: 'https://www.aajtak.in/rssfeeds/?id=home',
    cat: 'National',
    lang: 'HI',
    source: 'Aaj Tak'
  },
  {
    url: 'https://hindi.news18.com/commonfeeds/v1/hin/rss/nation/nation.xml',
    cat: 'National',
    lang: 'HI',
    source: 'News18'
  },

  // 🏏 Sports (Last 2 hours)
  {
    url: 'https://news.google.com/rss/search?q=(cricket+OR+IPL+OR+BCCI+OR+"Team+India")+when:2h&hl=en-IN&gl=IN&ceid=IN:en',
    cat: 'Sports',
    lang: 'EN',
    source: 'Sports Desk'
  },
  {
    url: 'https://news.google.com/rss/search?q=(क्रिकेट+OR+"टीम+इंडिया"+OR+IPL)+when:2h&hl=hi&gl=IN&ceid=IN:hi',
    cat: 'Sports',
    lang: 'HI',
    source: 'Sports Desk'
  },

  // 💻 Tech & Business (Last 3 hours)
  {
    url: 'https://news.google.com/rss/search?q=(AI+OR+tech+OR+smartphone+OR+ISRO)+India+when:3h&hl=en-IN&gl=IN&ceid=IN:en',
    cat: 'Tech',
    lang: 'EN',
    source: 'Tech Desk'
  },
  {
    url: 'https://news.google.com/rss/search?q=(Sensex+OR+Nifty+OR+RBI+OR+market+OR+business)+India+when:3h&hl=en-IN&gl=IN&ceid=IN:en',
    cat: 'Business',
    lang: 'EN',
    source: 'Business Desk'
  },

  // 🎬 Entertainment (Last 3 hours)
  {
    url: 'https://news.google.com/rss/search?q=(बॉलीवुड+OR+फिल्म+OR+बॉक्स+ऑफिस)+when:3h&hl=hi&gl=IN&ceid=IN:hi',
    cat: 'Entertainment',
    lang: 'HI',
    source: 'Entertainment Desk'
  },

  // ▶️ YouTube Live Breaking Channels (Fastest Breaking Uploads)
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtFQDgA8J8_iiwc5-KoAQlg',
    cat: 'YouTube',
    lang: 'EN',
    source: 'ANI News YT'
  },
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCt4t-jeY85JegMlZ-E5UWtA',
    cat: 'YouTube',
    lang: 'HI',
    source: 'Aaj Tak YT'
  },
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC9CYT9gSNLevX5ey2_6CK0Q',
    cat: 'YouTube',
    lang: 'HI',
    source: 'NDTV India YT'
  }
];

function decodeHtml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/g, "'")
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
  const maxAgeMs = 6 * 60 * 60 * 1000; // सिर्फ पिछले 6 घंटे की ताज़ा खबरें

  for (const block of blocks.slice(0, 12)) {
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

    // Google News हेडलाइन से "- Channel Name" हटाकर साफ़ करें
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

    // 6 घंटे से पुरानी खबरें छोड़ दें
    if (now - pubTime > maxAgeMs) continue;

    const rawDesc = extractTag(block, 'description') || extractTag(block, 'media:description') || '';
    let summary = decodeHtml(rawDesc);
    if (!summary || summary.length < 25 || summary === rawTitle) {
      summary = rawTitle;
    } else if (summary.length > 260) {
      summary = summary.slice(0, 257).trim() + '…';
    }

    let image = extractImage(block);
    if (isAtom && !image) {
      const vidMatch = link.match(/v=([a-zA-Z0-9_-]{11})/);
      if (vidMatch) image = `https://i.ytimg.com/vi/${vidMatch[1]}/hqdefault.jpg`;
    }

    const id = Buffer.from(link).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(-16);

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

async function fetchOne(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const sep = feed.url.includes('?') ? '&' : '?';
    const res = await fetch(`${feed.url}${sep}_t=${Date.now()}`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Cache-Control': 'no-cache'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    return parseFeed(xml, feed);
  } catch (e) {
    clearTimeout(timer);
    return [];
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

    // सबसे ताज़ा खबर (मिनट-दर-मिनट) सबसे ऊपर
    all.sort((a, b) => b.pubTime - a.pubTime);

    // डुप्लिकेट खबरें हटाएं
    const seen = new Set();
    const unique = [];
    for (const item of all) {
      const key = item.title.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '').slice(0, 42);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(item);
      }
    }

    return res.status(200).json({
      updatedAt: Date.now(),
      count: unique.length,
      items: unique.slice(0, 80)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch live news', items: [] });
  }
}
