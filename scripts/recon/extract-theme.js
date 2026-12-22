/* wee-recon theme layer v1: an expression to run inside any page. Returns the site-wide layer of the CURRENT view:
 * body and heading typography, link and button style, header / nav / footer metrics, container width and the colour roles in use.
 * The colour scheme of the view is recorded (the driver emulates prefers-color-scheme); `dark_rules` counts the dark media rules found. */
(() => {
	const clear = (c) => !c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
	const family = (f) => (f || '').split(',')[0].replace(/["']/g, '').trim();
	const typo = (e) => { if (!e) return null; const c = getComputedStyle(e); return { fontFamily: family(c.fontFamily), fontSize: c.fontSize, fontWeight: c.fontWeight, lineHeight: c.lineHeight, letterSpacing: c.letterSpacing, textTransform: c.textTransform, color: c.color }; };
	const first = (sel) => [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden');
	const out = { v: 1, url: location.href, vw: innerWidth, scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' };
	const b = getComputedStyle(document.body);
	out.body = Object.assign(typo(document.body), { backgroundColor: b.backgroundColor });
	out.headings = {};
	['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach((h) => { const e = first('main ' + h + ', ' + h); if (e) { const c = getComputedStyle(e); out.headings[h] = Object.assign(typo(e), { marginTop: c.marginTop, marginBottom: c.marginBottom }); } });
	const a = first('main a, article a, p a, a');
	if (a) { const c = getComputedStyle(a); out.link = { color: c.color, textDecoration: c.textDecorationLine, fontWeight: c.fontWeight }; }
	const btn = [...document.querySelectorAll('button, .button, .btn, input[type=submit], a[class*=button], a[class*=btn]')].find((e) => e.getBoundingClientRect().height > 0 && !clear(getComputedStyle(e).backgroundColor));
	if (btn) { const c = getComputedStyle(btn); out.button = Object.assign(typo(btn), { backgroundColor: c.backgroundColor, padding: c.padding, borderRadius: c.borderRadius, border: c.borderTopWidth + ' ' + c.borderTopStyle + ' ' + c.borderTopColor }); }
	const box = (e) => { if (!e) return null; const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return { height: Math.round(r.height), backgroundColor: c.backgroundColor, color: c.color, position: c.position, boxShadow: c.boxShadow, borderBottom: c.borderBottomWidth + ' ' + c.borderBottomStyle + ' ' + c.borderBottomColor, padding: c.padding }; };
	const header = first('header, [role=banner]'); out.header = box(header);
	const nav = header && header.querySelector('nav a, .menu a, li a'); out.nav = nav ? Object.assign(typo(nav), { gap: getComputedStyle(nav.closest('ul') || nav.parentElement).columnGap }) : null;
	out.footer = box(first('footer, [role=contentinfo]'));
	const widths = {};
	document.querySelectorAll('header > *, header > * > *, main > *, main > * > *, footer > *, footer > * > *').forEach((e) => { const w = Math.round(e.getBoundingClientRect().width); if (w > 200 && w < innerWidth - 2) widths[w] = (widths[w] || 0) + 1; });
	const top = Object.entries(widths).sort((x, y) => y[1] - x[1])[0]; out.container = top ? { width: +top[0], uses: top[1] } : null;
	const text = {}; const bg = {};
	[...document.body.querySelectorAll('*')].slice(0, 1500).forEach((e) => { const c = getComputedStyle(e); if (e.children.length === 0 && e.textContent.trim()) text[c.color] = (text[c.color] || 0) + 1; if (!clear(c.backgroundColor)) bg[c.backgroundColor] = (bg[c.backgroundColor] || 0) + 1; });
	const rank = (o) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, 12).map((x) => ({ value: x[0], uses: x[1] }));
	out.colours = { text: rank(text), background: rank(bg) };
	let dark = 0; let blocked = 0;
	[...document.styleSheets].forEach((s) => { try { [...s.cssRules].forEach((r) => { if (r.media && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)) dark++; }); } catch (e) { blocked++; } });
	out.dark_rules = dark; out.blocked_sheets = blocked;
	return out;
})()
