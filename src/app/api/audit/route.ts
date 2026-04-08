import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import tls from 'node:tls';
import type { LighthouseAudit } from '@/types/audit';

export const runtime = 'nodejs';
export const maxDuration = 30;

type HtmlAnalysis = {
  title: string;
  titleLength: number;
  metaDescription: string;
  metaDescriptionLength: number;
  canonical: string;
  h1Count: number;
  headings: {
    h1: number;
    h2: number;
    h3: number;
  };
  imagesTotal: number;
  imagesMissingAlt: number;
  internalLinks: number;
  externalLinks: number;
  hasViewport: boolean;
  hasLang: boolean;
  openGraphTags: number;
  hasTwitterCard: boolean;
};

type HeaderCheck = {
  title: string;
  present: boolean;
};

type TlsInfo = {
  tlsVersion: string;
  certificateIssuer: string;
  certificateValidTo: string;
};

type PageSpeedPayload = {
  lighthouseResult?: {
    categories?: {
      performance?: { score?: number };
      accessibility?: { score?: number };
      seo?: { score?: number };
      'best-practices'?: { score?: number };
    };
    audits?: Record<
      string,
      {
        title?: string;
        displayValue?: string;
        details?: { type?: string };
      }
    >;
  };
};

function normalizeUrl(input: string) {
  const trimmed = input.trim();
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return new URL(withProtocol).toString();
}

async function fetchPageSpeed(url: string, strategy: 'mobile' | 'desktop'): Promise<LighthouseAudit | null> {
  const endpoint = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
  endpoint.searchParams.set('url', url);
  endpoint.searchParams.set('strategy', strategy);
  ['performance', 'accessibility', 'best-practices', 'seo'].forEach((category) => {
    endpoint.searchParams.append('category', category);
  });

  const response = await fetch(endpoint.toString(), {
    headers: {
      'user-agent': 'Mozilla/5.0 Genspark Website Audit',
    },
    next: { revalidate: 0 },
  });

  if (!response.ok) {
    throw new Error(`PageSpeed request failed for ${strategy}`);
  }

  const data = (await response.json()) as PageSpeedPayload;
  const lighthouse = data.lighthouseResult;
  if (!lighthouse?.categories) {
    return null;
  }

  const audits = lighthouse.audits ?? {};
  const opportunityEntries = Object.values(audits)
    .filter((audit) => audit.details?.type === 'opportunity' && audit.title)
    .slice(0, 5)
    .map((audit) => audit.title as string);

  return {
    scores: {
      performance: Math.round((lighthouse.categories.performance?.score ?? 0) * 100),
      accessibility: Math.round((lighthouse.categories.accessibility?.score ?? 0) * 100),
      bestPractices: Math.round((lighthouse.categories['best-practices']?.score ?? 0) * 100),
      seo: Math.round((lighthouse.categories.seo?.score ?? 0) * 100),
    },
    metrics: {
      firstContentfulPaint: audits['first-contentful-paint']?.displayValue ?? 'N/A',
      largestContentfulPaint: audits['largest-contentful-paint']?.displayValue ?? 'N/A',
      totalBlockingTime: audits['total-blocking-time']?.displayValue ?? 'N/A',
      cumulativeLayoutShift: audits['cumulative-layout-shift']?.displayValue ?? 'N/A',
      speedIndex: audits['speed-index']?.displayValue ?? 'N/A',
      interactive: audits['interactive']?.displayValue ?? 'N/A',
    },
    opportunities: opportunityEntries,
  };
}

async function inspectPage(url: string) {
  const started = Date.now();
  const response = await fetch(url, {
    redirect: 'follow',
    headers: {
      'user-agent': 'Mozilla/5.0 Genspark Website Audit',
      accept: 'text/html,application/xhtml+xml',
    },
    next: { revalidate: 0 },
  });
  const html = await response.text();

  return {
    status: response.status,
    headers: response.headers,
    html,
    finalUrl: response.url,
    responseTimeMs: Date.now() - started,
    pageSizeKb: Math.round(Buffer.byteLength(html, 'utf8') / 1024),
  };
}

function analyzeHtml(html: string, currentUrl: string): HtmlAnalysis {
  const $ = cheerio.load(html);
  const currentHost = new URL(currentUrl).hostname;

  let internalLinks = 0;
  let externalLinks = 0;

  $('a[href]').each((_, element) => {
    const href = $(element).attr('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
      return;
    }

    try {
      const resolved = new URL(href, currentUrl);
      if (resolved.hostname === currentHost) {
        internalLinks += 1;
      } else {
        externalLinks += 1;
      }
    } catch {
      // Ignore invalid links.
    }
  });

  const title = $('title').first().text().trim();
  const metaDescription = $('meta[name="description"]').attr('content')?.trim() ?? '';
  const imagesTotal = $('img').length;
  const imagesMissingAlt = $('img')
    .toArray()
    .filter((image) => !$(image).attr('alt')?.trim()).length;

  return {
    title,
    titleLength: title.length,
    metaDescription,
    metaDescriptionLength: metaDescription.length,
    canonical: $('link[rel="canonical"]').attr('href')?.trim() ?? '',
    h1Count: $('h1').length,
    headings: {
      h1: $('h1').length,
      h2: $('h2').length,
      h3: $('h3').length,
    },
    imagesTotal,
    imagesMissingAlt,
    internalLinks,
    externalLinks,
    hasViewport: $('meta[name="viewport"]').length > 0,
    hasLang: $('html').attr('lang') !== undefined,
    openGraphTags: $('meta[property^="og:"]').length,
    hasTwitterCard: $('meta[name="twitter:card"]').length > 0,
  };
}

async function checkCrawlFiles(url: string) {
  const origin = new URL(url).origin;
  const [robotsResult, sitemapResult] = await Promise.allSettled([
    fetch(`${origin}/robots.txt`, { next: { revalidate: 0 } }),
    fetch(`${origin}/sitemap.xml`, { next: { revalidate: 0 } }),
  ]);

  return {
    robotsTxtFound: robotsResult.status === 'fulfilled' && robotsResult.value.ok,
    sitemapFound: sitemapResult.status === 'fulfilled' && sitemapResult.value.ok,
  };
}

function getHeaderChecks(headers: Headers) {
  const importantHeaders = [
    'strict-transport-security',
    'content-security-policy',
    'x-frame-options',
    'x-content-type-options',
    'referrer-policy',
    'permissions-policy',
    'cross-origin-opener-policy',
    'cross-origin-resource-policy',
  ];

  return importantHeaders.map((name) => ({
    name,
    present: headers.has(name),
    value: headers.get(name) ?? '',
  }));
}

async function getTlsCertificateInfo(hostname: string): Promise<TlsInfo> {
  return new Promise((resolve) => {
    const finish = (result: TlsInfo) => {
      resolve(result);
    };

    const socket = tls.connect(
      443,
      hostname,
      {
        servername: hostname,
        rejectUnauthorized: false,
      },
      () => {
        const cert = socket.getPeerCertificate();
        const protocol = socket.getProtocol();
        finish({
          tlsVersion: protocol || '',
          certificateIssuer: cert?.issuer?.O || cert?.issuer?.CN || '',
          certificateValidTo: cert?.valid_to || '',
        });
        socket.end();
      },
    );

    socket.setTimeout(5000, () => {
      socket.destroy();
      finish({ tlsVersion: '', certificateIssuer: '', certificateValidTo: '' });
    });

    socket.on('error', () => {
      finish({ tlsVersion: '', certificateIssuer: '', certificateValidTo: '' });
    });
  });
}

function average(values: number[]) {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function gradeFromScore(score: number) {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

function buildRecommendations(params: {
  seo: HtmlAnalysis & { robotsTxtFound: boolean; sitemapFound: boolean };
  securityScore: number;
  securityHeaders: Array<{ name: string; present: boolean; value: string }>;
  mobile: LighthouseAudit | null;
  desktop: LighthouseAudit | null;
}) {
  const recommendations: string[] = [];
  const { seo, securityHeaders, securityScore, mobile, desktop } = params;

  if (!seo.title) recommendations.push('Add a unique title tag so users and search engines can identify the page quickly.');
  if (seo.titleLength > 60) recommendations.push('Shorten the title tag to roughly 50–60 characters to avoid truncation in search results.');
  if (!seo.metaDescription) recommendations.push('Add a compelling meta description to improve search visibility and click-through rate.');
  if (!seo.canonical) recommendations.push('Add a canonical URL to reduce duplicate-content ambiguity.');
  if (seo.h1Count !== 1) recommendations.push('Use exactly one clear H1 heading to strengthen content hierarchy.');
  if (seo.imagesMissingAlt > 0) recommendations.push(`Add descriptive alt text to ${seo.imagesMissingAlt} image(s).`);
  if (!seo.hasViewport) recommendations.push('Add a viewport meta tag to improve mobile usability.');
  if (!seo.hasLang) recommendations.push('Set the HTML lang attribute to help browsers and assistive technologies.');
  if (!seo.robotsTxtFound) recommendations.push('Create a robots.txt file so crawlers can understand what to access.');
  if (!seo.sitemapFound) recommendations.push('Publish a sitemap.xml file to help search engines index the site faster.');

  if ((mobile?.scores.performance ?? 100) < 70) {
    recommendations.push('Improve mobile performance by optimizing images, reducing JavaScript, and cutting render-blocking resources.');
  }
  if ((desktop?.scores.performance ?? 100) < 70) {
    recommendations.push('Improve desktop performance with stronger caching, compression, and script optimization.');
  }
  if ((mobile?.scores.accessibility ?? 100) < 85) {
    recommendations.push('Review accessibility issues such as labels, contrast, and semantic HTML structure.');
  }
  if ((mobile?.scores.bestPractices ?? 100) < 85) {
    recommendations.push('Fix Lighthouse best-practice issues like insecure requests, console errors, and outdated code paths.');
  }
  if ((mobile?.scores.seo ?? 100) < 85) {
    recommendations.push('Strengthen on-page SEO signals by improving metadata, crawlability, and structured content.');
  }

  const missingHeaders = securityHeaders.filter((header) => !header.present).map((header) => header.name);
  if (missingHeaders.length > 0) {
    recommendations.push(`Add missing security headers such as ${missingHeaders.slice(0, 3).join(', ')}.`);
  }
  if (securityScore < 70) {
    recommendations.push('Harden transport security and security headers to improve resilience against common attacks.');
  }

  return recommendations.slice(0, 10);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { url?: string };
    if (!body.url || typeof body.url !== 'string') {
      return NextResponse.json({ error: 'Please provide a valid website URL.' }, { status: 400 });
    }

    const normalizedUrl = normalizeUrl(body.url);
    const page = await inspectPage(normalizedUrl);
    const seoFromHtml = analyzeHtml(page.html, page.finalUrl);

    const [crawlFiles, mobileResult, desktopResult, tlsInfo] = await Promise.allSettled([
      checkCrawlFiles(page.finalUrl),
      fetchPageSpeed(page.finalUrl, 'mobile'),
      fetchPageSpeed(page.finalUrl, 'desktop'),
      page.finalUrl.startsWith('https://')
        ? getTlsCertificateInfo(new URL(page.finalUrl).hostname)
        : Promise.resolve({ tlsVersion: '', certificateIssuer: '', certificateValidTo: '' }),
    ]);

    const mobile = mobileResult.status === 'fulfilled' ? mobileResult.value : null;
    const desktop = desktopResult.status === 'fulfilled' ? desktopResult.value : null;
    const crawlability = crawlFiles.status === 'fulfilled'
      ? crawlFiles.value
      : { robotsTxtFound: false, sitemapFound: false };
    const tls = tlsInfo.status === 'fulfilled'
      ? tlsInfo.value
      : { tlsVersion: '', certificateIssuer: '', certificateValidTo: '' };

    const securityHeaders = getHeaderChecks(page.headers);
    const securityScore = average([
      page.finalUrl.startsWith('https://') ? 100 : 0,
      Math.round((securityHeaders.filter((header) => header.present).length / securityHeaders.length) * 100),
      tls.tlsVersion ? 100 : 40,
    ]);

    const scoreCandidates = [
      mobile?.scores.performance,
      mobile?.scores.seo,
      mobile?.scores.accessibility,
      mobile?.scores.bestPractices,
      desktop?.scores.performance,
      desktop?.scores.seo,
      securityScore,
    ].filter((value): value is number => typeof value === 'number');

    const overallScore = average(scoreCandidates);
    const seo = { ...seoFromHtml, ...crawlability };

    return NextResponse.json({
      auditedUrl: normalizedUrl,
      fetchedUrl: page.finalUrl,
      generatedAt: new Date().toISOString(),
      overview: {
        overallScore,
        grade: gradeFromScore(overallScore),
        statusCode: page.status,
        pageSizeKb: page.pageSizeKb,
        responseTimeMs: page.responseTimeMs,
        usesHttps: page.finalUrl.startsWith('https://'),
      },
      lighthouse: {
        mobile,
        desktop,
      },
      seo,
      security: {
        score: securityScore,
        https: page.finalUrl.startsWith('https://'),
        tlsVersion: tls.tlsVersion,
        certificateIssuer: tls.certificateIssuer,
        certificateValidTo: tls.certificateValidTo,
        headerChecks: securityHeaders,
      },
      technical: {
        contentType: page.headers.get('content-type') ?? '',
        server: page.headers.get('server') ?? '',
        compressionEnabled: page.headers.has('content-encoding'),
        finalUrl: page.finalUrl,
      },
      recommendations: buildRecommendations({
        seo,
        securityScore,
        securityHeaders,
        mobile,
        desktop,
      }),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Unable to audit this website right now.',
      },
      { status: 500 },
    );
  }
}
