"use strict";

const copy = document.getElementById("copy");
const bibtex = document.getElementById("bibtex");
const status = document.getElementById("copy-status");
if (navigator.clipboard && window.isSecureContext) {
  copy.hidden = false;
  let reset;
  copy.addEventListener("click", async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(bibtex.textContent);
      copy.querySelector("span").textContent = "Copied";
      status.textContent = "Citation copied.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(bibtex);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.querySelector("span").textContent = "Text selected";
      status.textContent = "Clipboard unavailable. The citation is selected for copying.";
    }
    reset = setTimeout(() => {
      copy.querySelector("span").textContent = "Copy";
      status.textContent = "";
    }, 2500);
  });
}
