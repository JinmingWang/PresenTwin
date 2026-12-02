// Only the editor holds the selected folder and the launcher's management key.
// The sandboxed page and its audience copy receive a separate read-only URL.
async function openFolderPreview(readFile, entry) {
  const controller = new AbortController();
  const headers = {'X-PresenTwin-Key':launcherKey};
  const opened = await fetch('/preview/open', {method:'POST', headers});
  if (!opened.ok) throw Error(L(
    'Could not start the folder preview. Close PresenTwin and relaunch it with the updated desktop helper.',
    '无法打开文件夹预览。请关闭 PresenTwin，再使用更新后的桌面启动器重新打开。'));
  const {id, base} = await opened.json();
  const endpoint = action => '/preview/' + action + '?id=' + encodeURIComponent(id);
  async function reply(job) {
    let body;
    try {
      const file = await readFile(job.path);
      if (file) {
        const mime = file.type || 'application/octet-stream';
        if (htmlName(job.path)) {
          body = new Blob([stageDocument(await file.text(), null, base, job.path)], {type:'text/html;charset=utf-8'});
        } else if (/\.m?js$/i.test(job.path)) {
          body = file.slice(0, file.size, 'text/javascript');
        } else if (/\.css$/i.test(job.path)) {
          body = file.slice(0, file.size, 'text/css');
        } else body = file.slice(0, file.size, mime);
      }
    } finally {
      if (!controller.signal.aborted)
        await fetch(endpoint('reply') + '&job=' + encodeURIComponent(job.id) + (body ? '' : '&missing=1'),
          {method:'POST', headers, body, signal:controller.signal});
    }
  }
  async function listen() {
    while (!controller.signal.aborted) {
      try {
        const response = await fetch(endpoint('next'), {method:'POST', headers, signal:controller.signal});
        if (response.status === 404) return;
        if (!response.ok) throw Error('Folder preview unavailable');
        if (response.status !== 204) reply(await response.json()).catch(() => {});
      } catch {
        if (!controller.signal.aborted) await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }
  function close() {
    if (controller.signal.aborted) return;
    controller.abort();
    window.removeEventListener('pagehide', close);
    fetch(endpoint('close'), {method:'POST', headers, keepalive:true}).catch(() => {});
  }
  window.addEventListener('pagehide', close);
  listen();
  return {base, url:base + entry.split('/').map(encodeURIComponent).join('/'), close};
}
