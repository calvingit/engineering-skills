function mountDemos(demos, resolveHost, tr) {
  if (!demos?.length) return;
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:;";
  const baseCss = ':root{color-scheme:light;--bg:#fff;--panel:#f6f8fa;--fg:#1f2328;--muted:#59636e;--line:#d1d9e0;--accent:#0969da;--bad:#cf222e;--warn:#9a6700;--ok:#1a7f37}:root[data-theme=dark]{color-scheme:dark;--bg:#0d1117;--panel:#151b23;--fg:#e6edf3;--muted:#9198a1;--line:#30363d;--accent:#4493f8;--bad:#f85149;--warn:#d29922;--ok:#3fb950}*{box-sizing:border-box}html{height:auto}body{margin:0;padding:12px;display:flow-root;background:var(--bg);color:var(--fg);font:14px/1.55 system-ui,sans-serif;overflow-x:hidden}';
  const currentTheme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const bridge = id => '<script>(()=>{' +
    'const id=' + JSON.stringify(id) + ';' +
    'const setTheme=t=>{if(t!=="light"&&t!=="dark")return;document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;window.dispatchEvent(new CustomEvent("esk-theme",{detail:{theme:t}}));};' +
    'window.addEventListener("message",e=>{if(e.data&&e.data.type==="esk-theme")setTheme(e.data.theme);});' +
    'let last=0;' +
    'const report=()=>{const b=document.body;if(!b)return;const h=Math.ceil(Math.max(b.getBoundingClientRect().height,b.scrollHeight));if(h>0&&Math.abs(h-last)>1){last=h;parent.postMessage({type:"esk-resize",id,height:Math.min(Math.max(h,80),2400)},"*");}};' +
    'const start=()=>{if(typeof ResizeObserver!=="undefined"&&document.body)new ResizeObserver(report).observe(document.body);report();setTimeout(report,120);setTimeout(report,400);};' +
    'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();' +
    'window.addEventListener("load",report);' +
    '})();<' + '/script>';
  const buildSrcdoc = (demo, theme) => {
    const raw = demo.html.trim();
    const headInject = '<meta http-equiv="Content-Security-Policy" content="' + csp + '"><style>' + baseCss + '</style>';
    const bridgeScript = bridge(demo.id);
    if (/^(?:<!doctype\b|<html\b)/i.test(raw)) {
      let doc = /<html\b[^>]*\bdata-theme=/i.test(raw)
        ? raw
        : raw.replace(/<html\b/i, '<html data-theme="' + theme + '"');
      doc = /<head\b[^>]*>/i.test(doc)
        ? doc.replace(/<head\b[^>]*>/i, m => m + headInject)
        : doc.replace(/<html\b[^>]*>/i, m => m + '<head>' + headInject + '</head>');
      return /<\/body\s*>/i.test(doc)
        ? doc.replace(/<\/body\s*>/i, bridgeScript + '</body>')
        : doc + bridgeScript;
    }
    const lang = document.documentElement.lang || 'zh-CN';
    return '<!doctype html><html lang="' + lang + '" data-theme="' + theme + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + headInject + '</head><body>' + raw + bridgeScript + '</body></html>';
  };

  const frames = new Map();
  const sendTheme = frame => {
    try { frame.contentWindow?.postMessage({type: 'esk-theme', theme: currentTheme()}, '*'); } catch {}
  };
  const broadcastTheme = () => {
    for (const frame of frames.values()) sendTheme(frame);
  };

  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || data.type !== 'esk-resize' || typeof data.id !== 'string') return;
    const frame = frames.get(data.id);
    if (!frame || event.source !== frame.contentWindow) return;
    const height = Number(data.height);
    if (!Number.isFinite(height)) return;
    frame.style.height = Math.min(Math.max(Math.ceil(height), 80), 2400) + 'px';
  });

  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(broadcastTheme).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  }

  for (const demo of demos) {
    const host = resolveHost(demo);
    if (!host) continue;
    const card = document.createElement('figure');
    card.className = 'esk-demo';
    card.id = 'esk-demo-' + demo.id;
    const bar = document.createElement('figcaption');
    bar.className = 'esk-demo-bar';
    const heading = document.createElement('span');
    heading.className = 'esk-demo-title';
    heading.textContent = demo.title || tr('demoBadge');
    const badge = document.createElement('span');
    badge.className = 'esk-demo-badge';
    badge.textContent = tr('demoBadge');
    badge.title = tr('demoHint');
    bar.append(heading, badge);
    const frame = document.createElement('iframe');
    frame.className = 'esk-demo-frame';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.title = demo.title || demo.id;
    frame.style.height = (demo.height || 320) + 'px';
    frame.addEventListener('load', () => sendTheme(frame));
    frame.srcdoc = buildSrcdoc(demo, currentTheme());
    frames.set(demo.id, frame);
    card.append(bar, frame);
    host.append(card);
  }
}
