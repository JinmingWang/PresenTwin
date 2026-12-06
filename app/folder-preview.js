// Only the editor holds the selected folder and the launcher's management key.
// The sandboxed page and its audience copy receive a separate read-only URL.
async function openFolderPreview(readFile, entry) {
  const controller = new AbortController();
  const {signal} = controller;
  async function open() {
    const response = await launcherFetch('/preview/open', {signal});
    if (!response.ok) throw Error(L('Could not start the folder preview.', '无法打开文件夹预览。'));
    return response.json();
  }
  let lease = await open();
  const endpoint = (lease, action) => '/preview/' + action + '?id=' + encodeURIComponent(lease.id);
  const preview = {
    get base() { return lease.base; },
    get url() { return lease.base + entry.split('/').map(encodeURIComponent).join('/'); },
    close
  };
  async function reply(job, lease) {
    let body;
    try {
      const file = await readFile(job.path);
      if (file) {
        const mime = file.type || 'application/octet-stream';
        if (htmlName(job.path)) {
          body = new Blob([stageDocument(await file.text(), null, lease.base, job.path)], {type:'text/html;charset=utf-8'});
        } else if (/\.m?js$/i.test(job.path)) {
          body = file.slice(0, file.size, 'text/javascript');
        } else if (/\.css$/i.test(job.path)) {
          body = file.slice(0, file.size, 'text/css');
        } else body = file.slice(0, file.size, mime);
      }
    } finally {
      if (!controller.signal.aborted)
        await launcherFetch(endpoint(lease, 'reply') + '&job=' + encodeURIComponent(job.id) + (body ? '' : '&missing=1'),
          {body, signal});
    }
  }
  async function listen() {
    while (!controller.signal.aborted) {
      try {
        const response = await launcherFetch(endpoint(lease, 'next'), {signal});
        if (response.status === 404) {
          lease = await open();
          if (!signal.aborted && chapterPreview === preview) {
            const page = preview.pageKey || entry;
            $('#stage').src = lease.base + page.split('/').map(encodeURIComponent).join('/');
          }
          continue;
        }
        if (!response.ok) throw Error('Folder preview unavailable');
        if (response.status !== 204) reply(await response.json(), lease).catch(() => {});
      } catch {
        if (!controller.signal.aborted) await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
  }
  function close() {
    if (controller.signal.aborted) return;
    controller.abort();
    window.removeEventListener('pagehide', pageHidden);
    launcherFetch(endpoint(lease, 'close'), {keepalive:true}).catch(() => {});
  }
  function pageHidden(event) { if (!event.persisted) close(); }
  window.addEventListener('pagehide', pageHidden);
  listen();
  return preview;
}
