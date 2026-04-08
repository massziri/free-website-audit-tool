# Free Website Audit Tool

A polished Next.js app that performs free website audits for any URL.

## Features

- Mobile and desktop Lighthouse scores via Google PageSpeed Insights
- SEO checks for title, meta description, canonical tag, headings, alt text, Open Graph, Twitter cards, robots.txt, and sitemap.xml
- Security analysis for HTTPS, TLS details, and essential security headers
- Technical snapshot including status code, page size, response time, compression, and server hints
- Actionable recommendations generated from the audit results

## Stack

- Next.js 16
- React 19
- Tailwind CSS 4
- Cheerio for HTML parsing

## Run locally

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Note

The audit endpoint relies on live requests to the target website and the public Google PageSpeed Insights endpoint.
