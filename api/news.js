import crypto from 'crypto';

const FEEDS = [
  // ⚡ Top Real-Time Breaking Stories (All Indian Channels — No Keyword Restriction)
  { url: 'https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Top Hindi' },
  { url: 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'Top India' },
  { url: 'https://news.google.com/rss/headlines/section/topic/NATION?hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'India Desk' },
  { url: 'https://news.google.com/rss/headlines/section/topic/NATION?hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'India Desk' },

  // 📡 Direct Channel Real-Time Radar (Last 4 Hours — Never Blocked on Vercel)
  { url: 'https://news.google.com/rss/search?q=site%3Aaajtak.in+when%3A4h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Aaj Tak' },
  { url: 'https://news.google.com/rss/search?q=site%3Aindiatoday.in+when%3A4h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'India Today' },
  { url: 'https://news.google.com/rss/search?q=site%3Aaninews.in+when%3A4h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'ANI' },
  { url: 'https://news.google.com/rss/search?q=site%3Abhaskar.com+when%3A4h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Dainik Bhaskar' },
  { url: 'https://news.google.com/rss/search?q=site%3Alivehindustan.com+when%3A4h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Hindustan' },
  { url: 'https://news.google.com/rss/search?q=site%3Aamarujala.com+when%3A4h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Amar Ujala' },
  { url: 'https://news.google.com/rss/search?q=site%3Ahindustantimes.com+when%3A4h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'Hindustan Times' },

  // 🚨 Bing News Strict Date-Sorted Breaking & Viral Radar (Includes Real Photos)
  { url: 'https://www.bing.com/news/search?q=India+breaking+news&format=rss&mkt=en-IN&sortby=date', cat: 'National', lang: 'EN', source: 'Breaking Desk' },
  { url: 'https://www.bing.com/news/search?q=India+viral+trending+news&format=rss&mkt=en-IN&sortby=date', cat: 'Viral', lang: 'EN', source: 'Viral Desk' },
  { url: 'https://news.google.com/rss/search?q=viral+OR+trending+India+when%3A4h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Viral', lang: 'EN', source: 'Viral Desk' },

  // 📰 Fast Direct Feeds
  { url: 'https://www.indiatoday.in/rss/home', cat: 'National', lang: 'EN', source: 'India Today' },
  { url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', cat: 'National', lang: 'EN', source: 'Times of India' },
  { url: 'https://feeds.bbci.co.uk/hindi/rss.xml', cat: 'National', lang: 'HI', source: 'BBC Hindi' },

  // 🌍 World, 🏏 Sports, 💻 Tech, 💼 Business, 🎬 Entertainment
  { url: 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-IN&gl=IN&ceid=IN:en', cat: 'World', lang: 'EN', source: 'World Desk' },
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', cat: 'World', lang: 'EN', source: 'BBC World' },
  { url: 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en', cat: 'Sports', lang: 'EN', source: 'Sports Desk' },
  { url: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en', cat: 'Tech', lang: 'EN', source: 'Tech Desk' },
  { url: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en', cat: 'Business', lang: 'EN', source: 'Business Desk' },
  { url: 'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=hi&gl=IN&ceid=IN:hi', cat: 'Entertainment', lang: 'HI', source: 'Ent Desk' },

  // ▶️ YouTube Breaking News Channels
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtFQDgA8J8_iiwc5-KoAQlg', cat: 'YouTube', lang: 'EN', source: 'ANI News YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCt4t-jeY85JegMlZ-E5UWtA', cat: 'YouTube', lang: 'HI', source: 'Aaj Tak YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCYPvAwZP8pZhSMW8qs7cVCw', cat: 'YouTube', lang: 'EN', source: 'India Today YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCx8Z14PpntdaxCt2hakbQLQ', cat: 'YouTube', lang: 'HI', source: 'The Lallantop' }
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
  const bingImg = block.match(/<News:Image>([^<]+)<\/News:Image>/i);
  if (bingImg && bingImg[1]) {
    let u = bingImg[1].replace(/&amp;/g, '&').trim();
    if (u.includes('bing.com/th?id=')) {
      u = u.replace(/&w=\d+/g, '').replace(/&h=\d+/g, '') + '&w=1000&h=600&c=7&rs=1&p=0';
    }
    return u;
  }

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
  const maxAgeMs = 12 * 60 * 60 * 1000; // Sirf pichhle 12 ghante ki khabrein

  for (const block of blocks.slice(0, 10)) {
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

    // Bing News redirect URL se asli article link nikalna
    if (link.includes('bing.com/news/apiclick')) {
      const um = link.match(/[?&]url=([^&]+)/i);
      if (um) {
        try { link = decodeURIComponent(um[1]); } catch {}
      }
    }

    let sourceName = feed.source;
    const bingSrc = decodeHtml(extractTag(block, 'News:Source'));
    const srcTag = decodeHtml(extractTag(block, 'source'));
    if (bingSrc) sourceName = bingSrc;
    else if (srcTag) sourceName = srcTag;

    if (feed.url.includes('news.google.com') && rawTitle.includes(' - ')) {
      const parts = rawTitle.split(' - ');
      const last = parts.pop().trim();
      if (last.length < 35) {
        sourceName = last;
        rawTitle = parts.join(' - ').trim();
      }
    }

    const rawDate = extractTag(block, 'pubDate') || extractTag(block, 'published') || extractTag(block, 'updated');
    let pubTime = rawDate ? Date.parse(rawDate) : NaN;

    // Bina date ya galat date wali khabron ko "now" nahi banayenge (taaki purane interviews upar na aayein)
    if (Number.isNaN(pubTime)) continue;
    if (pubTime > now + 5 * 60 * 1000) pubTime = now - 5 * 60 * 1000;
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

async function fetchOne(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4200);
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

    // Sabse taaza breaking news (2m, 5m, 10m ago) sabse upar
    all.sort((a, b) => b.pubTime - a.pubTime);

    const seenTitle = new Set();
    const sourceCount = {};
    const balanced = [];

    for (const item of all) {
      const titleKey = item.title.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '').slice(0, 38);
      if (seenTitle.has(titleKey)) continue;

      const srcKey = (item.source || 'other').toLowerCase();
      sourceCount[srcKey] = (sourceCount[srcKey] || 0) + 1;
      if (sourceCount[srcKey] > 3) continue; // Ek source se max 3 stories

      seenTitle.add(titleKey);
      balanced.push(item);
    }

    return res.status(200).json({
      updatedAt: Date.now(),
      count: balanced.length,
      items: balanced.slice(0, 80)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch news', items: [] });
  }
}
