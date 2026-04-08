import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

export const maxDuration = 30;

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return NextResponse.json({ error: 'Invalid URL format' }, { status: 400 });
    }

    const startTime = Date.now();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    let response: Response;
    try {
      response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; FreeWebAuditBot/1.0)',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        redirect: 'follow',
      });
    } catch (fetchError: unknown) {
      clearTimeout(timeout);
      const errMsg = fetchError instanceof Error ? fetchError.message : 'Unknown error';
      const errName = fetchError instanceof Error ? fetchError.name : '';
      if (errName === 'AbortError') {
        return NextResponse.json({ error: 'Request timed out. The website took too long to respond.' }, { status: 504 });
      }
      return NextResponse.json({ error: `Failed to fetch the website: ${errMsg}` }, { status: 502 });
    }

    clearTimeout(timeout);

    const loadTime = Date.now() - startTime;
    const html = await response.text();
    const pageSize = new Blob([html]).size;
    const headers = response.headers;
    const $ = cheerio.load(html);

    // ===== PERFORMANCE =====
    const performanceIssues: string[] = [];
    const performancePasses: string[] = [];
    let performanceScore = 100;

    if (loadTime > 3000) { performanceIssues.push(`Slow response time: ${loadTime}ms (should be < 3s)`); performanceScore -= 25; }
    else if (loadTime > 1500) { performanceIssues.push(`Moderate response time: ${loadTime}ms (ideal < 1.5s)`); performanceScore -= 10; }
    else { performancePasses.push(`Fast response time: ${loadTime}ms`); }

    if (pageSize > 3000000) { performanceIssues.push(`Very large page size: ${formatBytes(pageSize)}`); performanceScore -= 25; }
    else if (pageSize > 1000000) { performanceIssues.push(`Large page size: ${formatBytes(pageSize)} (should be < 1MB)`); performanceScore -= 15; }
    else { performancePasses.push(`Page size is acceptable: ${formatBytes(pageSize)}`); }

    const scripts = $('script[src]').length;
    const styles = $('link[rel="stylesheet"]').length;
    const totalImg = $('img').length;
    const totalResources = scripts + styles + totalImg;

    if (totalResources > 80) { performanceIssues.push(`Too many resources: ${totalResources} (should be < 80)`); performanceScore -= 15; }
    else if (totalResources > 40) { performanceIssues.push(`Many resources: ${totalResources} (consider reducing)`); performanceScore -= 5; }
    else { performancePasses.push(`Reasonable resource count: ${totalResources}`); }

    const renderBlockingCSS = $('link[rel="stylesheet"]:not([media]):not([rel="preload"])').length;
    if (renderBlockingCSS > 3) { performanceIssues.push(`${renderBlockingCSS} potentially render-blocking CSS files`); performanceScore -= 10; }

    const nonAsyncScripts = $('script[src]:not([async]):not([defer]):not([type="module"])').length;
    if (nonAsyncScripts > 3) { performanceIssues.push(`${nonAsyncScripts} render-blocking scripts (add async/defer)`); performanceScore -= 10; }
    else if (nonAsyncScripts === 0 && scripts > 0) { performancePasses.push('All scripts use async/defer'); }

    const lazyImages = $('img[loading="lazy"]').length;
    if (totalImg > 5 && lazyImages === 0) { performanceIssues.push('No images use lazy loading'); performanceScore -= 5; }
    else if (lazyImages > 0) { performancePasses.push(`${lazyImages}/${totalImg} images use lazy loading`); }

    const preconnect = $('link[rel="preconnect"]').length;
    const preload = $('link[rel="preload"]').length;
    if (preconnect > 0 || preload > 0) { performancePasses.push(`Resource hints: ${preconnect} preconnect, ${preload} preload`); }

    performanceScore = Math.max(0, performanceScore);

    // ===== SEO =====
    const seoIssues: string[] = [];
    const seoPasses: string[] = [];
    let seoScore = 100;

    const title = $('title').text().trim() || null;
    const titleLength = title ? title.length : 0;
    if (!title) { seoIssues.push('Missing page title'); seoScore -= 20; }
    else if (titleLength < 30) { seoIssues.push(`Title too short: ${titleLength} chars (ideal 50-60)`); seoScore -= 10; }
    else if (titleLength > 60) { seoIssues.push(`Title too long: ${titleLength} chars (ideal 50-60)`); seoScore -= 5; }
    else { seoPasses.push(`Good title length: ${titleLength} chars`); }

    const description = $('meta[name="description"]').attr('content') || null;
    const descriptionLength = description ? description.length : 0;
    if (!description) { seoIssues.push('Missing meta description'); seoScore -= 15; }
    else if (descriptionLength < 120) { seoIssues.push(`Meta description too short: ${descriptionLength} chars (ideal 150-160)`); seoScore -= 5; }
    else if (descriptionLength > 160) { seoIssues.push(`Meta description too long: ${descriptionLength} chars (ideal 150-160)`); seoScore -= 5; }
    else { seoPasses.push(`Good meta description length: ${descriptionLength} chars`); }

    const h1Count = $('h1').length;
    const h2Count = $('h2').length;
    const h3Count = $('h3').length;
    if (h1Count === 0) { seoIssues.push('Missing H1 heading'); seoScore -= 15; }
    else if (h1Count > 1) { seoIssues.push(`Multiple H1 headings (${h1Count}) - should have exactly 1`); seoScore -= 10; }
    else { seoPasses.push('Has exactly one H1 heading'); }
    if (h2Count === 0) { seoIssues.push('No H2 subheadings found'); seoScore -= 5; }

    const imgWithoutAlt = $('img:not([alt]), img[alt=""]').length;
    if (imgWithoutAlt > 0) { seoIssues.push(`${imgWithoutAlt} images missing alt text`); seoScore -= Math.min(15, imgWithoutAlt * 3); }
    else if (totalImg > 0) { seoPasses.push('All images have alt text'); }

    const hasCanonical = $('link[rel="canonical"]').length > 0;
    if (!hasCanonical) { seoIssues.push('Missing canonical URL tag'); seoScore -= 5; }
    else { seoPasses.push('Canonical URL is defined'); }

    const hasRobots = $('meta[name="robots"]').length > 0;

    const hasOgTitle = $('meta[property="og:title"]').length > 0;
    const hasOgDesc = $('meta[property="og:description"]').length > 0;
    const hasOgImage = $('meta[property="og:image"]').length > 0;
    const hasOgTags = hasOgTitle && hasOgDesc && hasOgImage;
    if (!hasOgTags) { seoIssues.push('Missing Open Graph meta tags'); seoScore -= 5; }
    else { seoPasses.push('Open Graph tags are present'); }

    const hasTwitterCard = $('meta[name="twitter:card"]').length > 0;
    const hasTwitterTitle = $('meta[name="twitter:title"]').length > 0;
    const hasTwitterTags = hasTwitterCard && hasTwitterTitle;
    if (!hasTwitterTags) { seoIssues.push('Missing Twitter Card meta tags'); seoScore -= 3; }
    else { seoPasses.push('Twitter Card tags are present'); }

    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
    const wordCount = bodyText.split(' ').filter((w: string) => w.length > 0).length;
    if (wordCount < 300) { seoIssues.push(`Low word count: ${wordCount} (aim for 300+)`); seoScore -= 10; }
    else { seoPasses.push(`Good content length: ${wordCount} words`); }

    seoScore = Math.max(0, seoScore);

    // ===== SECURITY =====
    const securityIssues: string[] = [];
    const securityPasses: string[] = [];
    let securityScore = 100;

    const isHttps = parsedUrl.protocol === 'https:';
    if (!isHttps) { securityIssues.push('Site does not use HTTPS'); securityScore -= 30; }
    else { securityPasses.push('HTTPS is enabled'); }

    const secHeaders: Record<string, string | null> = {
      'x-frame-options': headers.get('x-frame-options'),
      'x-content-type-options': headers.get('x-content-type-options'),
      'strict-transport-security': headers.get('strict-transport-security'),
      'content-security-policy': headers.get('content-security-policy'),
      'x-xss-protection': headers.get('x-xss-protection'),
      'referrer-policy': headers.get('referrer-policy'),
      'permissions-policy': headers.get('permissions-policy'),
    };

    if (!secHeaders['x-frame-options']) { securityIssues.push('Missing X-Frame-Options header (clickjacking protection)'); securityScore -= 10; }
    else { securityPasses.push('X-Frame-Options header present'); }

    if (!secHeaders['x-content-type-options']) { securityIssues.push('Missing X-Content-Type-Options header'); securityScore -= 10; }
    else { securityPasses.push('X-Content-Type-Options header present'); }

    if (!secHeaders['strict-transport-security'] && isHttps) { securityIssues.push('Missing HSTS header'); securityScore -= 10; }
    else if (secHeaders['strict-transport-security']) { securityPasses.push('HSTS header present'); }

    if (!secHeaders['content-security-policy']) { securityIssues.push('Missing Content-Security-Policy header'); securityScore -= 10; }
    else { securityPasses.push('Content-Security-Policy header present'); }

    if (!secHeaders['referrer-policy']) { securityIssues.push('Missing Referrer-Policy header'); securityScore -= 5; }
    else { securityPasses.push('Referrer-Policy header present'); }

    if (!secHeaders['permissions-policy']) { securityIssues.push('Missing Permissions-Policy header'); securityScore -= 5; }
    else { securityPasses.push('Permissions-Policy header present'); }

    const httpResources = $('script[src^="http:"], link[href^="http:"], img[src^="http:"]').length;
    if (httpResources > 0 && isHttps) { securityIssues.push(`${httpResources} mixed content resources found`); securityScore -= 10; }
    else if (isHttps) { securityPasses.push('No mixed content detected'); }

    securityScore = Math.max(0, securityScore);

    // ===== MOBILE =====
    const mobileIssues: string[] = [];
    const mobilePasses: string[] = [];
    let mobileScore = 100;

    const viewportMeta = $('meta[name="viewport"]');
    const hasViewport = viewportMeta.length > 0;
    const viewportContent = viewportMeta.attr('content') || null;

    if (!hasViewport) { mobileIssues.push('Missing viewport meta tag'); mobileScore -= 30; }
    else {
      mobilePasses.push('Viewport meta tag is present');
      if (viewportContent && !viewportContent.includes('width=device-width')) {
        mobileIssues.push('Viewport does not include width=device-width'); mobileScore -= 10;
      }
      if (viewportContent && viewportContent.includes('user-scalable=no')) {
        mobileIssues.push('Zoom is disabled (bad for accessibility)'); mobileScore -= 10;
      }
    }

    const responsiveImages = $('img[srcset], picture source[srcset]').length > 0;
    if (!responsiveImages && totalImg > 3) { mobileIssues.push('No responsive images detected (consider srcset)'); mobileScore -= 10; }
    else if (responsiveImages) { mobilePasses.push('Responsive images detected'); }

    const mediaQueries = (html.match(/@media/g) || []).length;
    if (mediaQueries > 0) { mobilePasses.push(`${mediaQueries} CSS media queries found`); }
    else { mobileIssues.push('No CSS media queries detected'); mobileScore -= 10; }

    const touchIcon = $('link[rel="apple-touch-icon"], link[rel="apple-touch-icon-precomposed"]').length > 0;
    if (touchIcon) { mobilePasses.push('Apple touch icon found'); }
    else { mobileIssues.push('Missing Apple touch icon'); mobileScore -= 5; }

    mobileScore = Math.max(0, mobileScore);

    // ===== LINKS =====
    const linkIssues: string[] = [];
    const linkPasses: string[] = [];
    let linkScore = 100;

    const allLinks = $('a[href]');
    let internalLinks = 0;
    let externalLinks = 0;
    let linksWithoutText = 0;
    let nofollowLinks = 0;

    allLinks.each((_i: number, el: cheerio.Element) => {
      const href = $(el).attr('href') || '';
      const text = $(el).text().trim();
      const ariaLabel = $(el).attr('aria-label');
      const rel = $(el).attr('rel') || '';

      if (!text && !ariaLabel && $(el).find('img').length === 0) { linksWithoutText++; }
      if (rel.includes('nofollow')) { nofollowLinks++; }

      try {
        if (href.startsWith('http')) {
          const linkUrl = new URL(href);
          if (linkUrl.hostname === parsedUrl.hostname) internalLinks++;
          else externalLinks++;
        } else if (href.startsWith('/') || href.startsWith('#') || href.startsWith('./')) {
          internalLinks++;
        } else if (!href.startsWith('mailto:') && !href.startsWith('tel:') && !href.startsWith('javascript:')) {
          externalLinks++;
        }
      } catch {
        // invalid URL
      }
    });

    const totalLinks = internalLinks + externalLinks;
    if (totalLinks === 0) { linkIssues.push('No links found on the page'); linkScore -= 20; }
    else { linkPasses.push(`${totalLinks} total links found`); }

    if (linksWithoutText > 0) { linkIssues.push(`${linksWithoutText} links without descriptive text`); linkScore -= Math.min(15, linksWithoutText * 3); }
    else if (totalLinks > 0) { linkPasses.push('All links have descriptive text'); }

    if (internalLinks === 0 && totalLinks > 0) { linkIssues.push('No internal links found'); linkScore -= 10; }
    if (externalLinks === 0 && totalLinks > 5) { linkIssues.push('No external links (consider linking to authoritative sources)'); linkScore -= 5; }

    linkScore = Math.max(0, linkScore);

    // ===== TECHNICAL =====
    const techIssues: string[] = [];
    const techPasses: string[] = [];
    let techScore = 100;

    const hasDoctype = html.trimStart().toLowerCase().startsWith('<!doctype');
    if (!hasDoctype) { techIssues.push('Missing DOCTYPE declaration'); techScore -= 10; }
    else { techPasses.push('DOCTYPE is declared'); }

    const charset = $('meta[charset]').attr('charset') || null;
    if (!charset) { techIssues.push('Missing charset declaration'); techScore -= 5; }
    else { techPasses.push(`Charset declared: ${charset}`); }

    const language = $('html').attr('lang') || null;
    if (!language) { techIssues.push('Missing lang attribute on <html>'); techScore -= 5; }
    else { techPasses.push(`Language declared: ${language}`); }

    const hasFavicon = $('link[rel="icon"], link[rel="shortcut icon"]').length > 0;
    if (!hasFavicon) { techIssues.push('Missing favicon'); techScore -= 5; }
    else { techPasses.push('Favicon is defined'); }

    const hasStructuredData = $('script[type="application/ld+json"]').length > 0;
    if (!hasStructuredData) { techIssues.push('No structured data (JSON-LD) found'); techScore -= 5; }
    else { techPasses.push('Structured data (JSON-LD) found'); }

    const inlineScriptsCount = $('script:not([src])').length;
    const inlineStylesCount = $('style').length;
    if (inlineScriptsCount > 10) { techIssues.push(`${inlineScriptsCount} inline scripts (consider externalizing)`); techScore -= 5; }
    if (inlineStylesCount > 5) { techIssues.push(`${inlineStylesCount} inline style blocks (consider externalizing)`); techScore -= 5; }

    const deprecated = $('center, font, marquee, blink, spacer').length;
    if (deprecated > 0) { techIssues.push(`${deprecated} deprecated HTML tags found`); techScore -= 10; }
    else { techPasses.push('No deprecated HTML tags'); }

    techScore = Math.max(0, techScore);

    // ===== OVERALL SCORE =====
    const overallScore = Math.round(
      performanceScore * 0.2 +
      seoScore * 0.25 +
      securityScore * 0.2 +
      mobileScore * 0.15 +
      linkScore * 0.1 +
      techScore * 0.1
    );

    const result = {
      url: parsedUrl.toString(),
      timestamp: new Date().toISOString(),
      performance: {
        score: performanceScore,
        loadTime,
        pageSize,
        pageSizeFormatted: formatBytes(pageSize),
        resourceCount: totalResources,
        issues: performanceIssues,
        passes: performancePasses,
      },
      seo: {
        score: seoScore,
        title,
        titleLength,
        description,
        descriptionLength,
        h1Count,
        h2Count,
        h3Count,
        imgWithoutAlt,
        totalImages: totalImg,
        hasCanonical,
        hasRobots,
        hasOgTags,
        hasTwitterTags,
        wordCount,
        issues: seoIssues,
        passes: seoPasses,
      },
      security: {
        score: securityScore,
        isHttps,
        headers: secHeaders,
        issues: securityIssues,
        passes: securityPasses,
      },
      mobile: {
        score: mobileScore,
        hasViewport,
        viewportContent,
        usesResponsiveImages: responsiveImages,
        issues: mobileIssues,
        passes: mobilePasses,
      },
      links: {
        score: linkScore,
        totalLinks,
        internalLinks,
        externalLinks,
        linksWithoutText,
        nofollowLinks,
        issues: linkIssues,
        passes: linkPasses,
      },
      technical: {
        score: techScore,
        doctype: hasDoctype,
        charset,
        language,
        hasFavicon,
        hasStructuredData,
        inlineStyles: inlineStylesCount,
        inlineScripts: inlineScriptsCount,
        cssFiles: styles,
        jsFiles: scripts,
        issues: techIssues,
        passes: techPasses,
      },
      overallScore,
    };

    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error('Audit error:', error);
    const errMsg = error instanceof Error ? error.message : 'An unexpected error occurred';
    return NextResponse.json(
      { error: errMsg },
      { status: 500 }
    );
  }
}
