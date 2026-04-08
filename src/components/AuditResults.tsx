import type { AuditResponse } from '@/types/audit';

function ScoreBadge({ label, score }: { label: string; score: number }) {
  const color =
    score >= 90
      ? 'bg-emerald-500'
      : score >= 70
        ? 'bg-amber-500'
        : 'bg-rose-500';

  return (
    <div className="bg-white rounded-xl shadow-lg p-5 border border-gray-100">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-500">{label}</span>
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-white font-bold ${color}`}>
          {score}
        </span>
      </div>
      <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
      <div className="flex items-center gap-3 mb-5">
        <div className="text-3xl">{icon}</div>
        <h3 className="text-2xl font-bold text-gray-900">{title}</h3>
      </div>
      {children}
    </section>
  );
}

export function AuditResults({ results }: { results: AuditResponse }) {
  const mobileScores = results.lighthouse.mobile?.scores;
  const desktopScores = results.lighthouse.desktop?.scores;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <SectionCard title="Audit Overview" icon="📋">
        <div className="grid md:grid-cols-4 gap-4 mb-6">
          <div className="rounded-xl bg-slate-900 text-white p-5">
            <p className="text-sm text-slate-300">Overall score</p>
            <p className="text-4xl font-bold mt-2">{results.overview.overallScore}</p>
            <p className="text-slate-300 mt-2">Grade {results.overview.grade}</p>
          </div>
          <div className="rounded-xl bg-blue-50 p-5">
            <p className="text-sm text-blue-700">Response time</p>
            <p className="text-3xl font-bold text-blue-950 mt-2">{results.overview.responseTimeMs} ms</p>
          </div>
          <div className="rounded-xl bg-purple-50 p-5">
            <p className="text-sm text-purple-700">Page size</p>
            <p className="text-3xl font-bold text-purple-950 mt-2">{results.overview.pageSizeKb} KB</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-5">
            <p className="text-sm text-emerald-700">Protocol</p>
            <p className="text-3xl font-bold text-emerald-950 mt-2">{results.overview.usesHttps ? 'HTTPS' : 'HTTP'}</p>
          </div>
        </div>
        <div className="text-sm text-gray-600 space-y-1">
          <p><span className="font-semibold">Audited URL:</span> {results.auditedUrl}</p>
          <p><span className="font-semibold">Final URL:</span> {results.fetchedUrl}</p>
          <p><span className="font-semibold">Status code:</span> {results.overview.statusCode}</p>
          <p><span className="font-semibold">Generated:</span> {new Date(results.generatedAt).toLocaleString()}</p>
        </div>
      </SectionCard>

      <div className="grid lg:grid-cols-2 gap-8">
        <SectionCard title="Mobile Lighthouse" icon="📱">
          {mobileScores ? (
            <div className="grid sm:grid-cols-2 gap-4">
              <ScoreBadge label="Performance" score={mobileScores.performance} />
              <ScoreBadge label="SEO" score={mobileScores.seo} />
              <ScoreBadge label="Accessibility" score={mobileScores.accessibility} />
              <ScoreBadge label="Best practices" score={mobileScores.bestPractices} />
            </div>
          ) : (
            <p className="text-gray-600">Mobile Lighthouse data was unavailable for this URL.</p>
          )}
        </SectionCard>

        <SectionCard title="Desktop Lighthouse" icon="🖥️">
          {desktopScores ? (
            <div className="grid sm:grid-cols-2 gap-4">
              <ScoreBadge label="Performance" score={desktopScores.performance} />
              <ScoreBadge label="SEO" score={desktopScores.seo} />
              <ScoreBadge label="Accessibility" score={desktopScores.accessibility} />
              <ScoreBadge label="Best practices" score={desktopScores.bestPractices} />
            </div>
          ) : (
            <p className="text-gray-600">Desktop Lighthouse data was unavailable for this URL.</p>
          )}
        </SectionCard>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <SectionCard title="SEO & Content" icon="🎯">
          <div className="grid sm:grid-cols-2 gap-4 text-sm text-gray-700">
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="font-semibold text-gray-900 mb-1">Title tag</p>
              <p>{results.seo.title || 'Missing'}</p>
              <p className="mt-2 text-xs text-gray-500">Length: {results.seo.titleLength} characters</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="font-semibold text-gray-900 mb-1">Meta description</p>
              <p>{results.seo.metaDescription || 'Missing'}</p>
              <p className="mt-2 text-xs text-gray-500">Length: {results.seo.metaDescriptionLength} characters</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="font-semibold text-gray-900 mb-1">Headings</p>
              <p>H1: {results.seo.headings.h1} · H2: {results.seo.headings.h2} · H3: {results.seo.headings.h3}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="font-semibold text-gray-900 mb-1">Images</p>
              <p>Total: {results.seo.imagesTotal}</p>
              <p>Missing alt: {results.seo.imagesMissingAlt}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="font-semibold text-gray-900 mb-1">Links</p>
              <p>Internal: {results.seo.internalLinks}</p>
              <p>External: {results.seo.externalLinks}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="font-semibold text-gray-900 mb-1">Indexing signals</p>
              <p>Robots.txt: {results.seo.robotsTxtFound ? 'Found' : 'Missing'}</p>
              <p>Sitemap.xml: {results.seo.sitemapFound ? 'Found' : 'Missing'}</p>
            </div>
          </div>
          <div className="mt-4 text-sm text-gray-700 space-y-2">
            <p><span className="font-semibold">Canonical:</span> {results.seo.canonical || 'Missing'}</p>
            <p><span className="font-semibold">Viewport:</span> {results.seo.hasViewport ? 'Present' : 'Missing'}</p>
            <p><span className="font-semibold">HTML lang:</span> {results.seo.hasLang ? 'Present' : 'Missing'}</p>
            <p><span className="font-semibold">Open Graph tags:</span> {results.seo.openGraphTags}</p>
            <p><span className="font-semibold">Twitter card:</span> {results.seo.hasTwitterCard ? 'Present' : 'Missing'}</p>
          </div>
        </SectionCard>

        <SectionCard title="Security & Headers" icon="🔒">
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-sm text-emerald-700">Security score</p>
              <p className="text-3xl font-bold text-emerald-950 mt-2">{results.security.score}</p>
            </div>
            <div className="rounded-xl bg-sky-50 p-4">
              <p className="text-sm text-sky-700">TLS version</p>
              <p className="text-3xl font-bold text-sky-950 mt-2">{results.security.tlsVersion || 'N/A'}</p>
            </div>
          </div>
          <div className="text-sm text-gray-700 space-y-2 mb-4">
            <p><span className="font-semibold">HTTPS:</span> {results.security.https ? 'Enabled' : 'Not enabled'}</p>
            <p><span className="font-semibold">Certificate issuer:</span> {results.security.certificateIssuer || 'Unavailable'}</p>
            <p><span className="font-semibold">Certificate valid to:</span> {results.security.certificateValidTo || 'Unavailable'}</p>
          </div>
          <div className="space-y-2">
            {results.security.headerChecks.map((header) => (
              <div key={header.name} className="flex items-center justify-between rounded-lg border border-gray-100 px-4 py-3">
                <span className="font-medium text-gray-800">{header.name}</span>
                <span className={`text-sm font-semibold ${header.present ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {header.present ? 'Present' : 'Missing'}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Top Recommendations" icon="💡">
        {results.recommendations.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-4">
            {results.recommendations.map((item, index) => (
              <div key={index} className="rounded-xl bg-amber-50 border border-amber-100 p-4 text-gray-800">
                {item}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-600">No major issues detected. This website already looks strong.</p>
        )}
      </SectionCard>

      <SectionCard title="Technical Snapshot" icon="🛠️">
        <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-700">
          <div className="rounded-xl bg-gray-50 p-4">
            <p className="font-semibold text-gray-900">Content type</p>
            <p>{results.technical.contentType || 'Unknown'}</p>
          </div>
          <div className="rounded-xl bg-gray-50 p-4">
            <p className="font-semibold text-gray-900">Server</p>
            <p>{results.technical.server || 'Unknown'}</p>
          </div>
          <div className="rounded-xl bg-gray-50 p-4">
            <p className="font-semibold text-gray-900">Compression</p>
            <p>{results.technical.compressionEnabled ? 'Enabled' : 'Not detected'}</p>
          </div>
          <div className="rounded-xl bg-gray-50 p-4">
            <p className="font-semibold text-gray-900">Resolved URL</p>
            <p className="break-all">{results.technical.finalUrl}</p>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
