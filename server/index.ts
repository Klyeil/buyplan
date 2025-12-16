import express, { Request, Response } from 'express';
import cors from 'cors';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

const app = express();
const port = 5003;

app.use(cors());
app.use(express.json());

app.post('/api/scrape', async (req: Request, res: Response): Promise<void> => {
  let { url } = req.body;
  console.log(`[요청 원본] ${url}`);

  if (url.includes('?')) {
    url = url.split('?')[0];
  }

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new' as any,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--window-size=1920,1080',
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage'
      ],
      defaultViewport: { width: 1920, height: 1080 }
    });

    const page = await browser.newPage();

    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');

    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });

    await page.evaluate(async () => {
      await new Promise<void>((resolve) => {
        let totalHeight = 0;
        const distance = 100;
        const timer = setInterval(() => {
          window.scrollBy(0, distance);
          totalHeight += distance;
          if (totalHeight >= 1000) {
            clearInterval(timer);
            resolve();
          }
        }, 100);
      });
    });
    
    await new Promise(r => setTimeout(r, 1500));

    await page.screenshot({ path: 'debug_result.png', fullPage: false });

    // 데이터 추출 시작
    const data = await page.evaluate(() => {
      let title = document.title;
      let image = '';
      let price = 0;

      // [전략 1] JSON-LD 우선 확인
      try {
        const scriptTags = document.querySelectorAll('script[type="application/ld+json"]');
        for (const script of scriptTags) {
          const json = JSON.parse(script.textContent || '{}');
          if (json['@type'] === 'Product') {
            if (json.name) title = json.name;
            if (json.image) image = Array.isArray(json.image) ? json.image[0] : json.image;
            if (json.offers) {
              const offer = Array.isArray(json.offers) ? json.offers[0] : json.offers;
              if (offer.price) price = parseInt(offer.price, 10);
            }
          }
        }
      } catch (e) {}

      // [전략 2] 메타 태그 확인
      if (!image) image = document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';
      if (!title || title === '네이버') title = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || document.title;

      // [전략 3] 클래스명 탐색 (네이버 최신 패턴 포함)
      if (price === 0) {
        const selectors = [
          'strong.price_real', 'span.lowestPrice_price__fGK3d',
          'span._price_reload', '.price_num', 'span.price_inner', 
          'div.product_price strong', '.prod-price', '.total-price'
        ];
        for (const sel of selectors) {
          const el = document.querySelector(sel);
          if (el && el.textContent) {
            const num = parseInt(el.textContent.replace(/[^0-9]/g, ''), 10);
            if (num > 0) {
              price = num;
              break;
            }
          }
        }
      }

 
      if (price === 0) {
        const candidates: { price: number, fontSize: number }[] = [];
        const elements = document.querySelectorAll('span, strong, b, div, em');
        
        elements.forEach((el) => {
          const text = el.textContent?.trim();
          if (text && /^[0-9,]+원?$/.test(text)) {
            const num = parseInt(text.replace(/[^0-9]/g, ''), 10);
            if (num > 1000 && num < 100000000) {
              const style = window.getComputedStyle(el);
              const fontSize = parseFloat(style.fontSize);
              if (fontSize >= 16) {
                candidates.push({ price: num, fontSize });
              }
            }
          }
        });

        if (candidates.length > 0) {
          candidates.sort((a, b) => b.fontSize - a.fontSize);
          price = candidates[0].price;
        }
      }

      return { title, image, price };
    });

    console.log(`[크롤링 완료] 제목: ${data.title.substring(0, 20)}... / 가격: ${data.price}`);
    
    if (data.title.includes('존재하지') || data.title.includes('찾을 수')) {
        throw new Error('페이지가 존재하지 않음');
    }

    res.json({
      ...data,
      image: data.image || 'https://via.placeholder.com/150?text=No+Image',
      url: url,
      isError: false
    });

  } catch (error: any) {
    console.error('[크롤링 에러]', error.message);
    res.json({
      title: '정보를 가져오지 못했습니다 (직접 입력)',
      image: 'https://via.placeholder.com/150?text=Error',
      price: 0,
      url: url,
      isError: true
    });
  } finally {
    if (browser) await browser.close();
  }
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});