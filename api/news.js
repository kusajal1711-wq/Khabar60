import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 7000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  },
  customFields: {
    item: [
      ['media:content', 'mediaContent'],
      ['media:thumbnail', 'mediaThumbnail'],
      ['media:group', 'mediaGroup'],
      ['content:encoded', 'contentEncoded']
    ]
  }
});

const FEEDS = [
  { url: 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en', lang: 'en', cat: 'National', source: 'Google News' },
  { url: 'https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi', lang: 'hi', cat: 'National', source: 'Google News Hindi' },
  { url: 'https://news.google.com/rss/search?q=viral+OR+trending+india+when:1d&hl=en-IN&gl=IN&ceid=IN:en', lang: 'en', cat: 'Viral', source: 'Viral India' },
  { url: 'https://news.google.com/rss/search?q=वायरल+OR+ट्रेंडिंग+when:1d&hl=hi&gl=IN&ceid=IN:hi', lang: 'hi', cat: 'Viral', source: 'Viral Hindi' },
  { url: 'https://feeds.feedburner.com/ndtvnews-top-stories', lang: 'en', cat: 'National', source: 'NDTV' },
  { url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', lang: 'en', cat: 'National', source: 'Times of India' },
  { url: 'https://www.thehindu.com/news/national/feeder/default.rss', lang: 'en', cat: 'National', source: 'The Hindu' },
  { url: 'https://aajtak.intoday.in/rssfeeds/?id=home', lang: 'hi', cat: 'National', source: 'Aaj Tak' },
  { url: 'https://feeds.bbci.co.uk/hindi/rss.xml', lang: 'hi', cat: 'National', source: 'BBC Hindi' },
  { url: 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en', lang: 'en', cat: 'Sports', source: 'Sports News' },
  { url: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en', lang: 'en', cat: 'Tech', source: 'Tech News' },
  { url: 'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=hi&gl=IN&ceid=IN:hi', lang: 'hi', cat: 'Entertainment', source: 'Entertainment' },
  { url: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en', lang: 'en', cat: 'Business', source: 'Business News' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCt4t-jeY85JegMlZ-E5UWtA', lang: 'hi', cat: 'YouTube', source: 'Aaj Tak YT' },
  { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC9CYT9gSNLevX5ey2_6CK0Q', lang: 'hi', cat: 'YouTube', source: 'NDTV India YT' }
];

function cleanText(str = '') {
  return str
    .replace(/<[^>]*>/g, ' ')
    .replace(/#\S+/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractImage(item) {
  if (item.enclosure?.url) return item.enclosure.url;
  if (item.mediaContent?.$?.url) return item.mediaContent.$.url;
  if (item.mediaThumbnail?.$?.url) return item.mediaThumbnail.$.url;
  if (item.mediaGroup?.['media:thumbnail']?.[0]?.$?.url) {
    return item.mediaGroup['media:thumbnail'][0].$.url;
  }
  const html = item.contentEncoded || item.content || item.summary || '';
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match && match[1] && !match[1].includes('google.com')) return match[1];
  return '';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=60');

  const results = await Promise.allSettled(
    FEEDS.map(async (feed) => {
      const parsed = await parser.parseURL(feed.url);
      return (parsed.items || []).slice(0, 10).map((item) => {
        const title = cleanText(item.title || '');
        const rawSummary = cleanText(item.contentSnippet || item.summary || item.content || '');
        const summary = rawSummary.length > 30 ? rawSummary : title;
        const pubTime = new Date(item.isoDate || item.pubDate || Date.now()).getTime();
        return {
          id: Buffer.from((item.link || title).slice(0, 80)).toString('base64').replace(/[^a-zA-Z0-9]/g, ''),
          title,
          summary,
          link: item.link || '',
          image: extractImage(item),
          source: feed.source,
          cat: feed.cat,
          lang: feed.lang,
          pubTime: isNaN(pubTime) ? Date.now() : pubTime
        };
      });
    })
  );

  const seen = new Set();
  const allNews = [];

  for (const r of results) {
    if (r.status === 'fulfilled') {
      for (const item of r.value) {
        const key = item.title.toLowerCase().slice(0, 50);
        if (item.title && item.link && !seen.has(key)) {
          seen.add(key);
          allNews.push(item);
        }
      }
    }
  }

  allNews.sort((a, b) => b.pubTime - a.pubTime);

  res.status(200).json({
    count: allNews.length,
    updatedAt: Date.now(),
    items: allNews.slice(0, 100)
  });
}
