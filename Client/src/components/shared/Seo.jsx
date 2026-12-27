import { useEffect } from 'react';

const upsertMeta = (selector, attrs) => {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    document.head.appendChild(element);
  }
  Object.entries(attrs).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      element.setAttribute(key, value);
    }
  });
};

const upsertLink = (rel, href) => {
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
};

export default function Seo({
  title,
  description,
  image,
  type = 'website',
  robots = 'index, follow',
}) {
  useEffect(() => {
    if (title) document.title = title;

    const url = window.location.href;
    let imageUrl = image;
    if (image) {
      try {
        imageUrl = new URL(image, window.location.origin).href;
      } catch {
        imageUrl = image;
      }
    }

    if (description) {
      upsertMeta('meta[name="description"]', {
        name: 'description',
        content: description,
      });
    }

    upsertMeta('meta[name="robots"]', { name: 'robots', content: robots });

    upsertLink('canonical', url);

    upsertMeta('meta[property="og:title"]', {
      property: 'og:title',
      content: title || 'PropVista',
    });
    upsertMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: description || '',
    });
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: url });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: type });
    upsertMeta('meta[property="og:site_name"]', {
      property: 'og:site_name',
      content: 'PropVista',
    });
    if (image) {
      upsertMeta('meta[property="og:image"]', {
        property: 'og:image',
        content: imageUrl,
      });
    }

    upsertMeta('meta[name="twitter:card"]', {
      name: 'twitter:card',
      content: image ? 'summary_large_image' : 'summary',
    });
    upsertMeta('meta[name="twitter:title"]', {
      name: 'twitter:title',
      content: title || 'PropVista',
    });
    upsertMeta('meta[name="twitter:description"]', {
      name: 'twitter:description',
      content: description || '',
    });
    if (image) {
      upsertMeta('meta[name="twitter:image"]', {
        name: 'twitter:image',
        content: imageUrl,
      });
    }
  }, [title, description, image, type, robots]);

  return null;
}