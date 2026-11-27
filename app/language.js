// Interface language is independent of the imported page and user-authored text.
const languageKey = 'presentwin-language';
function initialLanguage() {
  try {
    const saved = localStorage.getItem(languageKey);
    if (['en', 'zh-CN'].includes(saved)) return saved;
  } catch {
    /* Language still works for this session when storage is disabled. */
  }
  return /^zh\b/i.test(navigator.language) ? 'zh-CN' : 'en';
}
let language = initialLanguage();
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
  select.onchange = () => {
    language = select.value;
    document.documentElement.lang = language;
    try {
      localStorage.setItem(languageKey, language);
    } catch {}
    document.getElementById('toast').textContent = '';
    render();
  };
}
document.documentElement.lang = language;
