import { useEffect } from 'react';

const SITE = 'Inkly';

// Sets the page title, meta description and canonical link for search engines and social previews.
// Single-page apps cannot change these for crawlers on the first request, so see README for prerendering.
export default function useDocumentMeta({ title, description }) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}` : SITE;

    if (description !== undefined) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'description';
        document.head.appendChild(meta);
      }
      meta.content = description;
    }

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = window.location.href.split('?')[0];

    return () => {
      document.title = SITE;
    };
  }, [title, description]);
}
