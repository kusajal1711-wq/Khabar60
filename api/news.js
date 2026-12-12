import crypto from 'crypto';

const FEEDS = [
  // Fast Breaking News Websites (Last 2-3 Hours)
  { url: 'https://news.google.com/rss/search?q=site%3Aaninews.in+when%3A2h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'ANI' },
  { url: 'https://news.google.com/rss/search?q=site%3Aptinews.com+when%3A3h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'PTI' },
  { url: 'https://news.google.com/rss/search?q=site%3Aaajtak.in+when%3A2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Aaj Tak' },
  { url: 'https://news.google.com/rss/search?q=site%3Aindiatoday.in+when%3A2h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'India Today' },
  { url: 'https://news.google.com/rss/search?q=site%3Aabplive.com+when%3A2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'ABP Live' },
  { url: 'https://news.google.com/rss/search?q=site%3Azeenews.india.com+when%3A2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Zee News' },
  { url: 'https://news.google.com/rss/search?q=site%3Ahindi.news18.com+when%3A2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'News18 Hindi' },
  { url: 'https://news.google.com/rss/search?q=site%3Abhaskar.com+when%3A2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Dainik Bhaskar' },
  { url: 'https://news.google.com/rss/search?q=site%3Aamarujala.com+when%3A2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Amar Ujala' },
  { url: 'https://news.google.com/rss/search?q=site%3Alivehindustan.com+when%3A2h&hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'Live Hindustan' },
  { url: 'https://news.google.com/rss/search?q=site%3Ahindustantimes.com+when%3A2h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'Hindustan Times' },
  { url: 'https://news.google.com/rss/search?q=site%3Atimesofindia.indiatimes.com+when%3A2h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'Times of India' },
  { url: 'https://news.google.com/rss/search?q=site%3Aindianexpress.com+when%3A2h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'Indian Express' },

  // Live Top Breaking Headlines (All Indian Websites)
  { url: 'https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi', cat: 'National', lang: 'HI', source: 'India Breaking' },
  { url: 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en', cat: 'National', lang: 'EN', source: 'India Breaking' },
  { url: 'https://www.bing.com/news/search?q=India+breaking+news&format=rss&mkt=en-IN&sortby=date', cat: 'National', lang: 'EN', source: 'Breaking Desk' },

  // X & General Viral Radar
  { url: 'https://news.google.com/rss/search?q=(viral+OR+trending+OR+%22on+X%22+OR+Twitter)+India+when%3A4h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Viral', lang: 'EN', source: 'X & Viral' },
  { url: 'https://www.bing.com/news/search?q=India+viral+trending+X+Twitter&format=rss&mkt=en-IN&sortby=date', cat: 'Viral', lang: 'EN', source: 'X & Viral' },

  // Direct Fast News Website RSS Feeds
  { url: 'https://www.indiatoday.in/rss/home', cat: 'National', lang: 'EN', source: 'India Today' },
  { url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', cat: 'National', lang: 'EN', source: 'Times of India' },
  { url: 'https://indianexpress.com/section/india/feed/', cat: 'National', lang: 'EN', source: 'Indian Express' },
  { url: 'https://www.thehindu.com/news/national/feeder/default.rss', cat: 'National', lang: 'EN', source: 'The Hindu' },
  { url: 'https://feeds.bbci.co.uk/hindi/rss.xml', cat: 'National', lang: 'HI', source: 'BBC Hindi' },
  { url: 'https://www.livemint.com/rss/news', cat: 'Business', lang: 'EN', source: 'Livemint' },

  // World, Sports, Tech, Business, Entertainment
  { url: 'https://news.google.com/rss/search?q=site%3Areuters.com+when%3A3h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'World', lang: 'EN', source: 'Reuters' },
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', cat: 'World', lang: 'EN', source: 'BBC World' },
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', cat: 'World', lang: 'EN', source: 'Al Jazeera' },
  { url: 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en', cat: 'Sports', lang: 'EN', source: 'Sports Desk' },
  { url: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en', cat: 'Tech', lang: 'EN', source: 'Tech Desk' },
  { url: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en', cat: 'Business', lang: 'EN', source: 'Business Desk' },
  { url: 'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=hi&gl=IN&ceid=IN:hi', cat: 'Entertainment', lang: 'HI', source: 'Ent Desk' },

  // YouTube Tab Only
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtFQDgA8J8_iiwc5-KoAQlg', cat: 'YouTube', lang: 'EN', source: 'ANI News YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCt4t-jeY85JegMlZ-E5UWtA', cat: 'YouTube', lang: 'HI', source: 'Aaj Tak YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCYPvAwZP8pZhSMW8qs7cVCw', cat: 'YouTube', lang: 'EN', source: 'India Today YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCx8Z14PpntdaxCt2hakbQLQ', cat: 'YouTube', lang: 'HI', source: 'The Lallantop' },

  // YouTube Shorts Tab Only (Official UUSH Shorts Playlists)
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHtFQDgA8J8_iiwc5-KoAQlg', cat: 'Shorts', lang: 'EN', source: 'ANI Shorts' },
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHt4t-jeY85JegMlZ-E5UWtA', cat: 'Shorts', lang: 'HI', source: 'Aaj Tak Shorts' },
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHYPvAwZP8pZhSMW8qs7cVCw', cat: 'Shorts', lang: 'EN', source: 'India Today Shorts' },
  { url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHx8Z14PpntdaxCt2hakbQLQ', cat: 'Shorts', lang: 'HI', source: 'Lallantop Shorts' },

  // Instagram Tab Only (Trending IG Reels & Viral News Radar)
  { url: 'https://news.google.com/rss/search?q=(Instagram+OR+%22Instagram+Reel%22+OR+%22on+Instagram%22)+India+when%3A8h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Instagram', lang: 'EN', source: 'Instagram Radar' },
  { url: 'https://news.google.com/rss/search?q=(Instagram+OR+%E0%A4%87%E0%A4%82%E0%A4%B8%E0%A5%8D%E0%A4%9F%E0%A4%BE%E0%A4%97%E0%A5%8D%E0%A4%B0%E0%A4%BE%E0%A4%AE+OR+%E0%A4%B0%E0%A5%80%E0%A4%B2)+%E0%A4%B5%E0%A4%BE%E0%A4%AF%E0%A4%B0%E0%A4%B2+when%3A12h&hl=hi&gl=IN&ceid=IN:hi', cat: 'Instagram', lang: 'HI', source: 'Instagram Radar' },
  { url: 'https://www.bing.com/news/search?q=Instagram+viral+reel+India+news&format=rss&mkt=en-IN&sortby=date', cat: 'Instagram', lang: 'EN', source: 'Instagram Radar' },

  // Facebook Tab Only (Trending FB Posts & Viral News Radar)
  { url: 'https://news.google.com/rss/search?q=(Facebook+OR+%22on+Facebook%22+OR+%22Facebook+post%22)+India+when%3A8h&hl=en-IN&gl=IN&ceid=IN:en', cat: 'Facebook', lang: 'EN', source: 'Facebook Radar' },
  { url: 'https://news.google.com/rss/search?q=(Facebook+OR+%E0%A4%AB%E0%A5%87%E0%A4%B8%E0%A4%AC%E0%A5%81%E0%A4%95)+%E0%A4%B5%E0%A4%BE%E0%A4%AF%E0%A4%B0%E0%A4%B2+when%3A12h&hl=hi&gl=IN&ceid=IN:hi', cat: 'Facebook', lang: 'HI', source: 'Facebook Radar' },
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
  let maxAgeMs = 6 * 60 * 60 * 1000;
  if (feed.cat === 'YouTube' || feed.cat === 'Shorts') maxAgeMs = 24 * 60 * 60 * 1000;
  else if (feed.cat === 'Instagram' || feed.cat === 'Facebook') maxAgeMs = 18 * 60 * 60 * 1000;

  for (const block of blocks.slice(0, 8)) {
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

    const finalCat = (feed.cat === 'YouTube' && /\/shorts\//i.test(link)) ? 'Shorts' : feed.cat;
    const id = crypto.createHash('md5').update(`${finalCat}|${link}|${rawTitle}`).digest('hex').slice(0, 14);

    items.push({
      id,
      title: rawTitle,
      summary,
      link,
      image,
      cat: finalCat,
      lang: feed.lang,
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
      const cap = bucket === 'WEB' ? 3 : 6;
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
