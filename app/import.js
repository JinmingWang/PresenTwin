function pageMetadata(html, file) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return {
    html,
    file,
    title: doc.title.trim() || file.replace(/\.html?$/i, '') || file,
    description: doc.querySelector('meta[name="description" i]')?.content.trim() || ''
  };
}
async function readWebPage(source, signal) {
  let response;
  try {
    response = await fetch(source.url, {
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw Error(
      L(
        'Could not read this URL. Check the address and connection. The site must allow cross-origin reads (CORS).',
        '无法读取该网址。请检查地址和网络连接。网站需要允许跨域读取（CORS）。'
      )
    );
  }
  if (!response.ok)
    throw Error(L('The site returned HTTP ', '网站返回 HTTP ') + response.status + '.');
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (mime && !['text/html', 'application/xhtml+xml'].includes(mime))
    throw Error(L('This URL must return an HTML page.', '此网址必须返回 HTML 网页。'));
  const html = await response.text();
  if (!html.trim()) throw Error(L('The website returned an empty page.', '网站返回了空白页面。'));
  const url = new URL(response.url);
  if (!url.hash) url.hash = new URL(source.url).hash;
  return { ...pageMetadata(html, source.url), url: url.href };
}

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
async function importFolder(readFile, entry) {
  const cache = new Map();
  const base = 'https://folder.invalid/';
  async function asset(url, owner, ancestors = []) {
    if (!url || /^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(url)) return url;
    const parsed = new URL(url, base + owner);
    const path = decodeURIComponent(parsed.pathname.slice(1));
    if (ancestors.includes(path))
      throw new Error(
        L('Circular stylesheet reference in ' + path, path + ' 中存在循环样式表引用。')
      );
    if (!cache.has(path)) {
      const file = await readFile(path);
      if (!file)
        throw new Error(
          L(
            'The folder is missing ' + url + ' (referenced by ' + owner + ').',
            owner + ' 引用的文件 ' + url + ' 不在此文件夹内。'
          )
        );
      let data;
      if (/\.css$/i.test(path)) {
        const css = await styles(await file.text(), path, [...ancestors, path]);
        data = await readDataUrl(new Blob([css], { type: 'text/css' }));
      } else {
        const mime = /\.m?js$/i.test(path) ? 'text/javascript' : file.type;
        data = await readDataUrl(new Blob([file], { type: mime || 'application/octet-stream' }));
      }
      cache.set(path, data);
    }
    return cache.get(path) + parsed.hash;
  }
  async function styles(css, owner, ancestors) {
    const refs =
      /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]+))\s*\)|@import\s+(?:"([^"]+)"|'([^']+)')/gi;
    let result = '',
      end = 0;
    for (const m of css.matchAll(refs)) {
      const target = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]).trim();
      const url = await asset(target, owner, ancestors);
      result +=
        css.slice(end, m.index) +
        (m[4] || m[5] ? '@import ' : '') +
        'url(' +
        JSON.stringify(url) +
        ')';
      end = m.index + m[0].length;
    }
    return result + css.slice(end);
  }
  const main = await readFile(entry);
  if (!main) throw Error(L('The entry page is missing.', '找不到入口页面。'));
  const doc = new DOMParser().parseFromString(await main.text(), 'text/html');
  for (const el of doc.querySelectorAll('[src],link[href],[poster],image[href]')) {
    for (const key of ['src', 'href', 'poster'])
      if (el.hasAttribute(key)) el.setAttribute(key, await asset(el.getAttribute(key), entry));
  }
  for (const el of doc.querySelectorAll('style'))
    el.textContent = await styles(el.textContent, entry, []);
  for (const el of doc.querySelectorAll('[style]'))
    el.setAttribute('style', await styles(el.getAttribute('style'), entry, []));
  return pageMetadata('<!doctype html>' + doc.documentElement.outerHTML, entry.split('/').pop());
}
