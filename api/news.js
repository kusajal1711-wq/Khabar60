import crypto from 'crypto';

const FEEDS = [
  // Direct Fast News Website RSS Feeds (असली फोटो + असली लिंक के साथ)
  { url: 'https://www.indiatoday.in/rss/home', cat: 'National', lang: 'EN', source: 'India Today' },
  { url: 'https://www.aajtak.in/rssfeeds/?id=home', cat: 'National', lang: 'HI', source: 'Aaj Tak' },
  { url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', cat: 'National', lang: 'EN', source: 'Times of India' },
  { url: 'https://navbharattimes.indiatimes.com/rssfeedsdefault.cms', cat: 'National', lang: 'HI', source: 'Navbharat Times' },
  { url: 'https://indianexpress.com/section/india/feed/', cat: 'National', lang: 'EN', source: 'Indian Express' },
  { url: 'https://www.thehindu.com/news/national/feeder/default.rss', cat: 'National', lang: 'EN', source: 'The Hindu' },
  { url: 'https://feeds.bbci.co.uk/hindi/rss.xml', cat: 'National', lang: 'HI', source: 'BBC Hindi' },
  { url: 'https://www.livemint.com/rss/news', cat: 'Business', lang: 'EN', source: 'Livemint' },
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', cat: 'World', lang: 'EN', source: 'BBC World' },
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', cat: 'World', lang: 'EN', source: 'Al Jazeera' },

  // Bing News Real-Time Breaking Feeds (हर खबर के साथ असली फोटो + असली वेबसाइट लिंक + Date Sorted)
  { url: 'https://www.bing.com/news/search?q=India+breaking+news&format=rss&mkt=en-IN&sortby=date', cat: 'National', lang: 'EN', source: 'Breaking Desk' },
  { url: 'https://www.bing.com/news/search?q=India+latest+news+ANI+PTI&format=rss&mkt=en-IN&sortby=date', cat: 'National', lang: 'EN', source: 'ANI / PTI' },
  { url: 'https://www.bing.com/news/search?q=site:aajtak.in+OR+site:bhaskar.com+OR+site:amarujala.com&format=rss&mkt=en-IN&sortby=date', cat: 'National', lang: 'HI', source: 'Hindi News' },
  { url: 'https://www.bing.com/news/search?q=site:livehindustan.com+OR+site:abplive.com+OR+site:hindi.news18.com&format=rss&mkt=en-IN&sortby=date', cat: 'National', lang: 'HI', source: 'Hindi News' },
  { url: 'https://www.bing.com/news/search?q=site:hindustantimes.com+OR+site:indiatoday.in+OR+site:indianexpress.com&format=rss&mkt=en-IN&sortby=date', cat: 'National', lang: 'EN', source: 'India News' },

  // Viral, World, Sports, Tech, Business, Entertainment (सभी फोटो के साथ)
  { url: 'https://www.bing.com/news/search?q=India+viral+trending+X+Twitter&format=rss&mkt=en-IN&sortby=date', cat: 'Viral', lang: 'EN', source: 'Viral Desk' },
  { url: 'https://www.bing.com/news/search?q=world+breaking+news+Reuters&format=rss&mkt=en-IN&sortby=date', cat: 'World', lang: 'EN', source: 'World Desk' },
  { url: 'https://www.bing.com/news/search?q=India+cricket+IPL+BCCI+sports&format=rss&mkt=en-IN&sortby=date', cat: 'Sports', lang: 'EN', source: 'Sports Desk' },
  { url: 'https://www.bing.com/news/search?q=India+technology+AI+ISRO+smartphone&format=rss&mkt=en-IN&sortby=date', cat: 'Tech', lang: 'EN', source: 'Tech Desk' },
  { url: 'https://www.bing.com/news/search?q=India+business+Sensex+Nifty+RBI+IPO&format=rss&mkt=en-IN&sortby=date', cat: 'Business', lang: 'EN', source: 'Business Desk' },
  { url: 'https://www.bing.com/news/search?q=Bollywood+film+box+office+India+news&format=rss&mkt=en-IN&sortby=date', cat: 'Entertainment', lang: 'EN', source: 'Ent Desk' },

  // YouTube Tab Only
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtFQDgA8J8_iiwc5-KoAQlg', cat: 'YouTube', lang: 'EN', source: 'ANI News YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCt4t-jeY85JegMlZ-E5UWtA', cat: 'YouTube', lang: 'HI', source: 'Aaj Tak YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCYPvAwZP8pZhSMW8qs7cVCw', cat: 'YouTube', lang: 'EN', source: 'India Today YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCx8Z14PpntdaxCt2hakbQLQ', cat: 'YouTube', lang: 'HI', source: 'The Lallantop' },

  // YouTube Shorts Tab Only
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHtFQDgA8J8_iiwc5-KoAQlg', cat: 'Shorts', lang: 'EN', source: 'ANI Shorts' },
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHt4t-jeY85JegMlZ-E5UWtA', cat: 'Shorts', lang: 'HI', source: 'Aaj Tak Shorts' },
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHYPvAwZP8pZhSMW8qs7cVCw', cat: 'Shorts', lang: 'EN', source: 'India Today Shorts' },
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHx8Z14PpntdaxCt2hakbQLQ', cat: 'Shorts', lang: 'HI', source: 'Lallantop Shorts' },

  // Instagram & Facebook Tabs Only (फोटो के साथ)
  { url: 'https://www.bing.com/news/search?q=Instagram+viral+reel+India+news&format=rss&mkt=en-IN&sortby=date', cat: 'Instagram', lang: 'EN', source: 'Instagram Radar' },
  { url: 'https://www.bing.com/news/search?q=Facebook+viral+video+post+India+news&format=rss&mkt=en-IN&sortby=date', cat: 'Facebook', lang: 'EN', source: 'Facebook Radar' }
];

const SOCIAL_TABS = new Set(['YouTube', 'Shorts', 'Instagram', 'Facebook']);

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
  // 1. Bing News Image (बिना किसी forced 16:9 crop के)
  const bingImg = block.match(/<News:Image>([^<]+)<\/News:Image>/i);
  if (bingImg && bingImg[1]) {
    let u = bingImg[1].replace(/&amp;/g, '&').trim();
    if (u.includes('bing.com/th?id=')) {
      u = u.replace(/&w=\d+/g, '').replace(/&h=\d+/g, '').replace(/&c=\d+/g, '') + '&w=1080';
    }
    return u;
  }

  // 2. CDATA के अंदर छिपी इमेज या media/enclosure टैग्स निकालें
  const cleanBlock = block.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const patterns = [
    /<media:content[^>]+url=["']([^"']+)["']/i,
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];
  for (const p of patterns) {
    const m = cleanBlock.match(p);
    if (m && m[1] && m[1].startsWith('http') && !/googleusercontent\.com\/news|1x1|pixel|favicon/i.test(m[1])) {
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
  let maxAgeMs = 12 * 60 * 60 * 1000;
  if (feed.cat === 'YouTube' || feed.cat === 'Shorts') maxAgeMs = 24 * 60 * 60 * 1000;
  else if (feed.cat === 'Instagram' || feed.cat === 'Facebook') maxAgeMs = 24 * 60 * 60 * 1000;

  for (const block of blocks.slice(0, 10)) {
    let rawTitle = decodeHtml(extractTag(block, 'title'));
    if (!rawTitle || rawTitle.length < 10) continue;

    let link = '';
    if (isAtom) {
      const lm = block.match(/<link[^>]+href=["']([^"']+)["']/i);
      link = lm ? lm[1] : '';
    } else {
      link = decodeHtml(extractTag(block, 'link'));
    }
    if (!link) continue;

    if (feed.cat !== 'YouTube' && feed.cat !== 'Shorts' && /youtube\.com|youtu\.be/i.test(link)) continue;

    // Bing News redirect से असली न्यूज़ वेबसाइट का लिंक निकालें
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

    const rawDate = extractTag(block, 'pubDate') || extractTag(block, 'published') || extractTag(block, 'updated');
    let pubTime = rawDate ? Date.parse(rawDate) : NaN;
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
      const vidMatch = link.match(/(?:v=|shorts\/)([a-zA-Z0-9_-]{11})/);
      if (vidMatch) image = `https://i.ytimg.com/vi/${vidMatch[1]}/hqdefault.jpg`;
    }

    // भाषा अपने आप पहचानें (हिंदी अक्षर हों तो HI, वरना EN)
    const detectedLang = /[\u0900-\u097F]/.test(rawTitle) ? 'HI' : feed.lang;
    const finalCat = (feed.cat === 'YouTube' && /\/shorts\//i.test(link)) ? 'Shorts' : feed.cat;
    const id = crypto.createHash('md5').update(`${finalCat}|${link}|${rawTitle}`).digest('hex').slice(0, 14);

    items.push({
      id,
      title: rawTitle,
      summary,
      link,
      image,
      cat: finalCat,
      lang: detectedLang,
      source: sourceName,
      pubTime
    });
  }

  return items;
}

async function fetchOne(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3800);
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

    const webNews = [];
    const socialBuckets = { YouTube: [], Shorts: [], Instagram: [], Facebook: [] };
    const seenByBucket = new Set();
    const sourceCount = {};

    for (const item of all) {
      const bucket = SOCIAL_TABS.has(item.cat) ? item.cat : 'WEB';
      const titleKey = `${bucket}|${item.title.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '').slice(0, 38)}`;
      if (seenByBucket.has(titleKey)) continue;

      const srcKey = `${bucket}|${(item.source || 'other').toLowerCase()}`;
      const cap = bucket === 'WEB' ? 4 : 6;
      sourceCount[srcKey] = (sourceCount[srcKey] || 0) + 1;
      if (sourceCount[srcKey] > cap) continue;

      seenByBucket.add(titleKey);
      if (bucket === 'WEB') {
        if (webNews.length < 75) webNews.push(item);
      } else if (socialBuckets[bucket].length < 18) {
        socialBuckets[bucket].push(item);
      }
    }

    const finalItems = [
      ...webNews,
      ...socialBuckets.YouTube,
      ...socialBuckets.Shorts,
      ...socialBuckets.Instagram,
      ...socialBuckets.Facebook
    ];

    return res.status(200).json({
      updatedAt: Date.now(),
      count: finalItems.length,
      items: finalItems
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch news', items: [] });
  }
}
