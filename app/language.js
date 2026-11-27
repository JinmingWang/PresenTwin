// Interface language is independent of the imported page and user-authored text.
const browserLanguage = () => /^zh\b/i.test(navigator.language) ? 'zh-CN' : 'en';
let language = browserLanguage();
function L(en, zh) {
  return language === 'zh-CN' ? zh : en;
}
function languageControl() {
  return (
    '<label class="language-control"><span class="language-label">' +
    L('Interface language', '界面语言') +
    '</span><select id="language" lang="mul"><option lang="en" value="en">English</option>' +
    '<option lang="zh-CN" value="zh-CN">简体中文</option></select></label>'
  );
}
function bindLanguageControl(render) {
  const select = document.getElementById('language');
  select.value = language;
  select.onchange = guard(async () => {
    const next = select.value;
    await updateSettings({language:next});
    language = next;
    document.documentElement.lang = language;
    render();
  });
}
document.documentElement.lang = language;
