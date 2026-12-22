/* wee-recon states v1: an expression to run inside any page. Reads the :hover, :focus, :focus-visible and :active rules of the
 * readable stylesheets (an in-page script cannot force a pseudo state) and returns, per matched element, the declarations that
 * state sets. `p` is the same path id extract.js uses, so a state joins its element. Cross-origin sheets are counted in `blocked`. */
(() => {
	const STATE = /:(hover|focus-visible|focus|active)\b/;
	const pathOf = (el) => { const parts = []; for (let n = el; n && n !== document.body; n = n.parentElement) parts.unshift([...n.parentElement.children].indexOf(n)); return ['0'].concat(parts).join('.'); };
	const out = []; let blocked = 0; let rules = 0; const seen = new Set();
	const visit = (list) => [...list].forEach((r) => {
		if (r.cssRules && !r.selectorText) { if (!r.media || matchMedia(r.media.mediaText).matches) visit(r.cssRules); return; }
		if (!r.selectorText || !STATE.test(r.selectorText)) return;
		rules++;
		r.selectorText.split(',').forEach((sel) => {
			const m = sel.match(STATE); if (!m) return;
			const base = sel.replace(/:(hover|focus-visible|focus|active)\b/g, '').replace(/\s+$/, '').trim() || '*';
			let els; try { els = document.querySelectorAll(base); } catch (e) { return; }
			const decl = {}; for (let i = 0; i < r.style.length; i++) { const k = r.style[i]; decl[k] = r.style.getPropertyValue(k); }
			[...els].slice(0, 40).forEach((el) => { const key = pathOf(el) + '|' + m[1] + '|' + sel; if (seen.has(key) || out.length >= 600) return; seen.add(key); out.push({ p: pathOf(el), state: m[1], tag: el.tagName.toLowerCase(), s: decl }); });
		});
	});
	[...document.styleSheets].forEach((s) => { try { visit(s.cssRules); } catch (e) { blocked++; } });
	return { v: 1, url: location.href, vw: innerWidth, rules, blocked, truncated: out.length >= 600, states: out };
})()
