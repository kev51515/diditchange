import axios from 'axios';
import * as cheerio from 'cheerio';

export interface FetchResult {
  html: string;
  $: cheerio.CheerioAPI;
  status: number;
}

const TIMEOUT_MS = 15_000;
const MAX_RESPONSE_SIZE = 5 * 1024 * 1024; // 5 MB

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (compatible; DidItChange/1.0; +https://diditchange.app)',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.5',
};

export async function fetchPage(url: string): Promise<FetchResult> {
  const response = await axios.get(url, {
    headers: HEADERS,
    timeout: TIMEOUT_MS,
    maxRedirects: 5,
    responseType: 'text',
    maxContentLength: MAX_RESPONSE_SIZE,
    maxBodyLength: MAX_RESPONSE_SIZE,
    validateStatus: (s) => s < 500, // don't throw on 4xx
  });

  const html = response.data as string;
  const $ = cheerio.load(html);

  return { html, $, status: response.status };
}
