export type LighthouseAudit = {
  scores: {
    performance: number;
    accessibility: number;
    bestPractices: number;
    seo: number;
  };
  metrics: Record<string, string>;
  opportunities: string[];
};

export type HeaderCheck = {
  name: string;
  present: boolean;
  value: string;
};

export type AuditResponse = {
  auditedUrl: string;
  fetchedUrl: string;
  generatedAt: string;
  overview: {
    overallScore: number;
    grade: string;
    statusCode: number;
    pageSizeKb: number;
    responseTimeMs: number;
    usesHttps: boolean;
  };
  lighthouse: {
    mobile: LighthouseAudit | null;
    desktop: LighthouseAudit | null;
  };
  seo: {
    title: string;
    titleLength: number;
    metaDescription: string;
    metaDescriptionLength: number;
    canonical: string;
    h1Count: number;
    headings: { h1: number; h2: number; h3: number };
    imagesTotal: number;
    imagesMissingAlt: number;
    internalLinks: number;
    externalLinks: number;
    hasViewport: boolean;
    hasLang: boolean;
    openGraphTags: number;
    hasTwitterCard: boolean;
    robotsTxtFound: boolean;
    sitemapFound: boolean;
  };
  security: {
    score: number;
    https: boolean;
    tlsVersion: string;
    certificateIssuer: string;
    certificateValidTo: string;
    headerChecks: HeaderCheck[];
  };
  technical: {
    contentType: string;
    server: string;
    compressionEnabled: boolean;
    finalUrl: string;
  };
  recommendations: string[];
};
