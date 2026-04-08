'use client';

import { useState } from 'react';
import { AuditResults } from '@/components/AuditResults';
import type { AuditResponse } from '@/types/audit';

export default function Home() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AuditResponse | null>(null);
  const [error, setError] = useState('');

  const handleAudit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResults(null);

    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      const data: AuditResponse | { error?: string } = await response.json();

      if (!response.ok) {
        const message = 'error' in data && data.error ? data.error : 'Failed to audit website';
        throw new Error(message);
      }

      setResults(data as AuditResponse);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred during the audit';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="container mx-auto px-4 py-12">
        <header className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            🔍 Free Website Audit Tool
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Get instant insights about any website&apos;s performance, SEO, and technical health — completely free.
          </p>
        </header>

        <div className="max-w-3xl mx-auto mb-12">
          <form onSubmit={handleAudit} className="bg-white rounded-2xl shadow-xl p-8">
            <div className="flex flex-col gap-4">
              <label htmlFor="url" className="text-lg font-semibold text-gray-700">
                Enter Website URL
              </label>
              <div className="flex flex-col gap-4 sm:flex-row">
                <input
                  type="url"
                  id="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com"
                  required
                  className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition text-gray-900"
                  disabled={loading}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-8 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors shadow-lg"
                >
                  {loading ? 'Analyzing...' : 'Audit Now'}
                </button>
              </div>
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
                  {error}
                </div>
              )}
            </div>
          </form>
        </div>

        {loading && (
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-block h-16 w-16 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
            <p className="mt-4 text-lg text-gray-600">Analyzing your website...</p>
          </div>
        )}

        {results && <AuditResults results={results} />}

        <div className="max-w-5xl mx-auto mt-20">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-10">
            What We Analyze
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <div className="text-4xl mb-4">⚡</div>
              <h3 className="text-xl font-semibold mb-2">Performance</h3>
              <p className="text-gray-600">Page speed, loading behavior, and Lighthouse performance signals.</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <div className="text-4xl mb-4">🎯</div>
              <h3 className="text-xl font-semibold mb-2">SEO Analysis</h3>
              <p className="text-gray-600">Meta tags, heading structure, image alt text, sitemap, and robots coverage.</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <div className="text-4xl mb-4">🔒</div>
              <h3 className="text-xl font-semibold mb-2">Security</h3>
              <p className="text-gray-600">HTTPS, TLS, and important response headers that protect visitors.</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <div className="text-4xl mb-4">📱</div>
              <h3 className="text-xl font-semibold mb-2">Mobile Readiness</h3>
              <p className="text-gray-600">Viewport handling, mobile Lighthouse scores, and device-facing quality checks.</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <div className="text-4xl mb-4">🔗</div>
              <h3 className="text-xl font-semibold mb-2">Link Health</h3>
              <p className="text-gray-600">Internal and external link counts to understand content structure.</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <div className="text-4xl mb-4">📊</div>
              <h3 className="text-xl font-semibold mb-2">Technical Snapshot</h3>
              <p className="text-gray-600">Status code, server hints, compression, and payload size at a glance.</p>
            </div>
          </div>
        </div>

        <footer className="text-center mt-20 text-gray-600">
          <p>Built with Next.js and deployed on Vercel.</p>
        </footer>
      </div>
    </div>
  );
}
