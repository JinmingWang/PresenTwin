const ICONS = {
  warning: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 2v1"/>',
  library:
    '<rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><rect x="3" y="15" width="7" height="6" rx="1"/><rect x="14" y="15" width="7" height="6" rx="1"/>',
  star: '<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4L2.8 9.7l6.4-.9Z"/>',
  book: '<path d="M3 5c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2Z"/><path d="M12 7v14"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>',
  note: '<path d="M5 3h14v13l-5 5H5z"/><path d="M14 21v-6h5M8 8h8m-8 4h6"/>',
  laser: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  magnify: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  play: '<path d="m8 4 12 8-12 8z"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  edit: '<path d="m4 16 12-12 4 4L8 20l-5 1Zm9-9 4 4"/>',
  file: '<path d="M5 2h9l5 5v15H5zM14 2v6h5"/><path d="m10 11-3 3 3 3m4-6 3 3-3 3"/>',
  terminal: '<path d="m4 7 5 5-5 5m7 1h8"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  resize: '<path d="M5 19 19 5M12 19l7-7"/>',
  grip: '<path d="M8 5h1m6 0h1M8 12h1m6 0h1M8 19h1m6 0h1" stroke-width="3"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
  sort: '<path d="M3 5h17M3 11h12M3 17h7"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  grid: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
  cursor: '<path d="m4 3 6 17 3-7 7-3Z"/>',
  disk: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 14h18m-4 2.5h1"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5m-4-14-2 18"/>'
};
function icon(name, size = 18) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    ICONS[name] +
    '</svg>'
  );
}
function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}
