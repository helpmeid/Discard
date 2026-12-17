(() => {
  "use strict";
  const FOLDER_ID = "19uDs5DvxyLNaElsNC0gwMTtfFsRpVSu9";
  const FOLDER_EMBED = "https://drive.google.com/embeddedfolderview?id=" + FOLDER_ID + "#grid";
  const FOLDER_URL = "https://drive.google.com/drive/folders/" + FOLDER_ID + "?usp=sharing";

  const root = document.createElement("section");
  root.id = "discardMovies";
  root.hidden = true;
  root.setAttribute("aria-label", "Movies");
  root.innerHTML = `
    <style>
      #discardMovies{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:#0c1422;color:#eef4ff;font:14px system-ui,-apple-system,"Segoe UI",sans-serif}
      #discardMovies[hidden]{display:none!important}
      #discardMovies .dm-head{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 18px;border-bottom:1px solid #ffffff1b;background:#111d30}
      #discardMovies .dm-mark{display:grid;place-items:center;width:38px;height:38px;border:1px solid #91b7e34d;border-radius:12px;background:#203653;color:#dcecff;font-size:20px}
      #discardMovies .dm-heading{flex:1;min-width:0}
      #discardMovies .dm-heading strong{display:block;font-size:18px;letter-spacing:-.02em}
      #discardMovies .dm-heading small{display:block;margin-top:2px;color:#a8bad2;font-size:11px}
      #discardMovies button{border:1px solid #ffffff25;border-radius:9px;background:#263a56;color:#f4f8ff;padding:9px 13px;font:600 12px inherit;cursor:pointer}
      #discardMovies button:hover{background:#345176}
      #discardMovies .dm-open{white-space:nowrap}
      #discardMovies .dm-frame-wrap{position:relative;flex:1;min-height:0;background:#101722}
      #discardMovies iframe{display:block;width:100%;height:100%;border:0;background:#fff}
      #discardMovies .dm-foot{padding:8px 14px;color:#9fb1c9;background:#111d30;border-top:1px solid #ffffff15;font-size:11px;text-align:center}
      @media(max-width:520px){#discardMovies .dm-head{padding:8px 10px;gap:8px}#discardMovies .dm-heading small{max-width:180px}#discardMovies .dm-open{padding:8px;font-size:11px}}
    </style>
    <header class="dm-head">
      <span class="dm-mark" aria-hidden="true">▶</span>
      <div class="dm-heading"><strong>Movies</strong><small>Choose a video from the shared movie library</small></div>
      <button class="dm-open" type="button">Open Drive folder</button>
      <button class="dm-close" type="button" aria-label="Close Movies">Close</button>
    </header>
    <div class="dm-frame-wrap"><iframe title="Movies in Google Drive" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <footer class="dm-foot">Select a movie in the Drive grid. Use the player's fullscreen control for full-screen playback.</footer>
  `;
  document.body.append(root);
  const frame = root.querySelector("iframe");
  const close = () => { root.hidden = true; frame.src = "about:blank"; };
  const open = () => {
    root.hidden = false;
    if (frame.src === "about:blank" || !frame.src) frame.src = FOLDER_EMBED;
  };
  root.querySelector(".dm-close").addEventListener("click", close);
  root.querySelector(".dm-open").addEventListener("click", () => window.open(FOLDER_URL, "_blank", "noopener"));
  root.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
  window.openDiscardMovies = open;
  window.closeDiscardMovies = close;
})();
