// Plugin wiring: one left-rail entry, one main panel, dictionaries and styles.

const PANEL_ID = 'chemical-structure-editor';

const STYLES = `
.cse-page { display:flex; flex-direction:column; height:100%; min-height:520px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font-size:13px; }
.cse-page *, .cse-page *::before, .cse-page *::after { box-sizing:border-box; }
.cse-page { container-type: inline-size; }
.cse-header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; padding:calc(18px + var(--dsh-frame-top-clearance, 0px)) 20px 12px calc(20px + var(--dsh-frame-leading-clearance, 0px)); }
.cse-header-text { min-width:0; }
.cse-title { margin:0; font-size:17px; font-weight:600; letter-spacing:0.01em; }
.cse-subtitle { margin:4px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cse-header-actions { display:flex; gap:8px; align-items:center; flex-wrap:wrap; justify-content:flex-end; }
.cse-input { height:30px; width:180px; padding:0 10px; border-radius:8px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:inherit; font:inherit; }
.cse-btn { height:30px; padding:0 12px; border-radius:8px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; cursor:pointer; }
.cse-btn:hover:not(:disabled) { border-color:var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); }
.cse-btn:disabled { opacity:0.5; cursor:default; }
.cse-btn-primary { background:color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-label-primary); }
.cse-btn-primary:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent); }
.cse-btn-full { width:100%; margin-top:10px; }
.cse-toolbar { display:flex; flex-wrap:wrap; gap:8px 10px; align-items:center; padding:0 20px 10px calc(20px + var(--dsh-frame-leading-clearance, 0px)); }
.cse-group { display:flex; align-items:center; gap:6px; }
.cse-group-label { font-size:11px; color:var(--dsw-alias-label-secondary); margin-right:2px; text-transform:uppercase; letter-spacing:0.06em; }
.cse-sep { width:1px; height:20px; background:var(--dsw-alias-border-l1); }
.cse-chip { height:28px; padding:0 10px; border-radius:999px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; cursor:pointer; display:inline-flex; align-items:center; gap:4px; }
.cse-chip:hover:not(:disabled) { color:var(--dsw-alias-label-primary); border-color:var(--dsw-alias-border-l2); }
.cse-chip:disabled { opacity:0.45; cursor:default; }
.cse-chip.cse-chip-on { background:color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-label-primary); }
.cse-bond-chip { min-width:34px; justify-content:center; }
.cse-element { width:32px; height:28px; border-radius:8px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); font:inherit; font-size:12px; font-weight:600; cursor:pointer; }
.cse-element:hover { background:var(--dsw-alias-bg-layer-2); }
.cse-element[aria-pressed="true"] { border-width:2px; background:var(--dsw-alias-bg-layer-2); }
.cse-icon-btn { height:28px; min-width:28px; padding:0 6px; border-radius:7px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); cursor:pointer; font-size:14px; line-height:1; }
.cse-icon-btn:hover:not(:disabled) { color:var(--dsw-alias-label-primary); border-color:var(--dsw-alias-border-l2); }
.cse-icon-btn:disabled { opacity:0.4; cursor:default; }
.cse-icon-btn-wide { font-size:12px; padding:0 8px; }
.cse-page button:focus-visible, .cse-page input:focus-visible, .cse-page textarea:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px; }
.cse-body { display:flex; gap:14px; padding:0 20px 12px calc(20px + var(--dsh-frame-leading-clearance, 0px)); flex:1; min-height:0; }
.cse-canvas-pane { position:relative; flex:1 1 auto; min-width:0; display:flex; flex-direction:column; gap:8px; }
.cse-quick { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.cse-quick-label { font-size:11px; letter-spacing:0.06em; color:var(--dsw-alias-label-secondary); text-transform:uppercase; }
.cse-quick-input { flex:1 1 220px; min-width:0; height:30px; padding:0 10px; border-radius:8px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:inherit; font:inherit; font-size:12px; font-family:ui-monospace, SFMono-Regular, Menlo, monospace; }
.cse-quick-error { flex-basis:100%; }
.cse-example-group { display:flex; flex-direction:column; gap:4px; }
.cse-group-title { margin:0; font-size:11px; font-weight:600; color:var(--dsw-alias-label-secondary); }
.cse-canvas { position:relative; flex:1; min-width:0; min-height:240px; border-radius:12px; border:1px solid var(--dsw-alias-border-l2); background-color:var(--dsw-alias-bg-layer-1); background-image:radial-gradient(var(--dsw-alias-border-l2) 1px, transparent 1px); background-size:22px 22px; overflow:hidden; }
.cse-svg { position:absolute; left:0; top:0; color:var(--dsw-alias-label-primary); }
.cse-svg:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px; }
.cse-empty { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; pointer-events:none; text-align:center; padding:24px; }
.cse-empty-title { margin:0; font-size:14px; font-weight:600; color:var(--dsw-alias-label-secondary); }
.cse-empty-hint { margin:0; max-width:340px; font-size:12px; line-height:1.5; color:var(--dsw-alias-label-secondary); opacity:0.85; }
.cse-zoom-controls { position:absolute; right:10px; bottom:10px; display:flex; align-items:center; gap:4px; padding:4px; border-radius:10px; background:var(--dsw-alias-bg-overlay); border:1px solid var(--dsw-alias-border-l1); }
.cse-zoom-label { font-size:11px; color:var(--dsw-alias-label-secondary); min-width:38px; text-align:center; font-variant-numeric:tabular-nums; }
.cse-panel { width:320px; flex:0 0 320px; display:flex; flex-direction:column; min-height:0; border:1px solid var(--dsw-alias-border-l2); border-radius:12px; background:var(--dsw-alias-bg-layer-1); overflow:hidden; }
.cse-tabs { display:flex; gap:2px; padding:6px 8px 0; border-bottom:1px solid var(--dsw-alias-border-l1); }
.cse-tab { appearance:none; border:0; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; padding:6px 10px 8px; cursor:pointer; border-bottom:2px solid transparent; }
.cse-tab:hover { color:var(--dsw-alias-label-primary); }
.cse-tab.cse-tab-on { color:var(--dsw-alias-label-primary); border-bottom-color:var(--dsw-alias-brand-primary); font-weight:600; }
.cse-panel-body { padding:12px; overflow:auto; flex:1; min-height:0; }
.cse-stack { display:flex; flex-direction:column; gap:8px; }
.cse-props { margin:0; display:flex; flex-direction:column; gap:2px; }
.cse-prop-row { display:flex; justify-content:space-between; gap:12px; padding:5px 0; border-bottom:1px solid var(--dsw-alias-border-l1); }
.cse-prop-row dt { color:var(--dsw-alias-label-secondary); font-size:12px; }
.cse-prop-row dd { margin:0; font-size:12px; font-variant-numeric:tabular-nums; text-align:right; }
.cse-h3 { margin:10px 0 0; font-size:11px; text-transform:uppercase; letter-spacing:0.07em; color:var(--dsw-alias-label-secondary); font-weight:600; }
.cse-code-row { display:flex; gap:6px; align-items:flex-start; }
.cse-code { flex:1; min-width:0; padding:8px; border-radius:8px; background:var(--dsw-alias-bg-layer-2); font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:11px; line-height:1.5; word-break:break-all; color:var(--dsw-alias-label-primary); max-height:96px; overflow:auto; }
.cse-textarea { width:100%; padding:8px; border-radius:8px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-base); color:inherit; font:inherit; font-size:12px; resize:vertical; }
.cse-btn-row { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.cse-examples { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:6px; }
.cse-example { display:flex; flex-direction:column; align-items:center; gap:2px; padding:6px 2px; border-radius:9px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-base); color:inherit; font:inherit; cursor:pointer; }
.cse-example:hover { border-color:var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); }
.cse-example-name { font-size:11px; color:var(--dsw-alias-label-secondary); }
.cse-saved { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:4px; }
.cse-saved-row { display:flex; align-items:center; gap:4px; }
.cse-saved-open { flex:1; display:flex; align-items:center; gap:8px; padding:4px; border-radius:8px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-base); color:inherit; font:inherit; cursor:pointer; text-align:left; min-width:0; }
.cse-saved-open:hover { border-color:var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); }
.cse-saved-name { font-size:12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cse-thumb { display:block; color:var(--dsw-alias-label-primary); flex:0 0 auto; }
.cse-muted { color:var(--dsw-alias-label-secondary); font-size:12px; margin:0; }
.cse-warn { color:var(--dsw-alias-label-primary); background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 16%, transparent); border-left:3px solid var(--dsw-alias-state-warn-primary); border-radius:6px; padding:5px 8px; font-size:12px; margin:0; }
.cse-error { color:var(--dsw-alias-label-primary); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent); border-left:3px solid var(--dsw-alias-state-error-primary); border-radius:6px; padding:5px 8px; font-size:12px; margin:0; }
.cse-ok { color:var(--dsw-alias-label-primary); font-size:12px; margin:0; }
.cse-status { display:flex; justify-content:space-between; gap:16px; padding:0 20px 12px calc(20px + var(--dsh-frame-leading-clearance, 0px)); font-size:11px; }
.cse-status-keys { white-space:nowrap; }
@container (max-width: 720px) {
  .cse-body { flex-direction:column; }
  .cse-panel { width:auto; flex:0 0 auto; max-height:340px; }
  .cse-header { flex-direction:column; align-items:stretch; }
  .cse-header-actions { justify-content:flex-start; }
  .cse-input { width:100%; flex:1 1 140px; }
  .cse-status-keys { display:none; }
}
@media (max-width: 900px) {
  .cse-body { flex-direction:column; }
  .cse-panel { width:auto; flex:0 0 auto; max-height:340px; }
  .cse-header { flex-direction:column; align-items:stretch; }
  .cse-header-actions { justify-content:flex-start; }
  .cse-input { width:100%; flex:1 1 140px; }
  .cse-status-keys { display:none; }
}
.cse-sr { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; border:0; }
`;

let pluginCtx = null;
let layoutHandle = null;

function syncLanguage() {
  try {
    const snapshot = pluginCtx && pluginCtx.locale ? pluginCtx.locale.getLocale() : null;
    const raw = snapshot && (snapshot.active || snapshot.locale || snapshot.id);
    setLocale(raw || 'en');
  } catch (error) {
    setLocale('en');
  }
}

function apply(ctx) {
  pluginCtx = ctx;

  ctx.effect(() => {
    const offDictionary = ctx.locale.register(NS, DICT);
    syncLanguage();
    const offSubscribe = ctx.locale.subscribe(() => syncLanguage());
    return () => {
      if (typeof offSubscribe === 'function') offSubscribe();
      if (typeof offDictionary === 'function') offDictionary();
    };
  }, 'chemical-structure-editor: dictionaries');

  ctx.effect(() => {
    const readTheme = () => {
      try {
        const theme = ctx.get ? ctx.get('theme') : null;
        const snapshot = theme && theme.getTheme ? theme.getTheme() : null;
        setColorScheme(snapshot && snapshot.active ? snapshot.active.colorScheme : 'light');
      } catch (error) {
        setColorScheme('light');
      }
    };
    readTheme();
    const off =
      typeof ctx.on === 'function'
        ? ctx.on('theme/change', (snapshot) => {
            try {
              setColorScheme(snapshot && snapshot.active ? snapshot.active.colorScheme : 'light');
            } catch (error) {
              /* the next render keeps the last known scheme */
            }
          })
        : undefined;
    return () => {
      if (typeof off === 'function') off();
    };
  }, 'chemical-structure-editor: theme scheme');

  ctx.effect(() => {
    if (typeof document === 'undefined' || !document.head) return undefined;
    const style = document.createElement('style');
    style.setAttribute('data-plugin', NS);
    style.textContent = STYLES;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'chemical-structure-editor: styles');

  ctx.inject(['layout'], (layoutCtx) => {
    layoutHandle = layoutCtx.layout || null;
    layoutCtx.effect(() => () => {
      layoutHandle = null;
    }, 'chemical-structure-editor: layout handle');
  });

  ctx.effect(() => {
    const offPage = ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, EditorPage);
    const offRail = ctx.slots.register(
      { name: 'sidebar.panellist', id: PANEL_ID, order: 14, label: () => t('title'), locale: NS },
      RailGlyph,
    );
    return () => {
      if (layoutHandle && layoutHandle.panelInfo) {
        try {
          if (layoutHandle.panelInfo.getSnapshot().activePanelId === PANEL_ID) layoutHandle.selectPanel(null);
        } catch (error) {
          /* the panel info snapshot is optional */
        }
      }
      if (typeof offRail === 'function') offRail();
      if (typeof offPage === 'function') offPage();
    };
  }, 'chemical-structure-editor: panel and rail entry');
}
