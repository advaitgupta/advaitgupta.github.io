// Keep full-quality review movies in the repository without packing them into
// GitHub Pages' size-limited site artifact. Their filenames include content IDs.
export function mediaURL(value, base = document.baseURI) {
  const url = new URL(value, base);
  const site = new URL(base);
  if (url.origin === site.origin &&
      /^\/(visualizer|samples1)\/clips\/[^/]+\.mp4$/.test(url.pathname)) {
    return "https://raw.githubusercontent.com/advaitgupta/advaitgupta.github.io/main" +
      url.pathname + url.search + url.hash;
  }
  return value;
}
