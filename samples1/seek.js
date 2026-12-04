const video = document.getElementById('source');
for (const link of document.querySelectorAll('[data-seek]')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const seek = () => {
      video.currentTime = Number(link.dataset.seek);
      video.play().catch(() => video.focus());
    };
    if (video.readyState >= 1) seek();
    else {
      video.addEventListener('loadedmetadata', seek, {once: true});
      video.load();
    }
  });
}
