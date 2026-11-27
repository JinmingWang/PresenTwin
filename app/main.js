async function boot() {
  if (location.hash === '#audience') {
    const requested = new URL(location.href).searchParams.get('pt-lang');
    if (requested === 'en' || requested === 'zh-CN') language = requested;
    const html = audienceDocument();
    document.open();
    document.write(html);
    document.close();
    return;
  }
  try {
    db = await openLibrary(EXAMPLES);
    await refresh();
    renderLibrary();
    await syncAnnotationFolder();
  } catch (err) {
    function unavailable() {
      app.innerHTML =
        '<main class="content">' +
        languageControl() +
        '<h1>' +
        L('Library unavailable', '资料库无法打开') +
        '</h1><p>' +
        L(
          'Allow this browser to store local data and reopen PresenTwin. You can also serve this file on localhost with a stable address.',
          '请允许浏览器保存本地数据后重新打开 PresenTwin。也可以使用固定的本地服务器地址打开此文件。'
        ) +
        '</p><p class="error">' +
        safe(err.message) +
        '</p></main>';
      bindLanguageControl(unavailable);
    }
    unavailable();
  }
}
window.addEventListener('DOMContentLoaded', boot, { once: true });
