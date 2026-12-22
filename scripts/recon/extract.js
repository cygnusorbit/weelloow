/* wee-recon extract v1: run inside any page (an expression: returns the page tree for the CURRENT viewport).
 * Walks the DOM, keeps a path id (p) per element so the tablet/mobile passes can be matched to the desktop pass,
 * classifies nodes (heading / text / button / image / box) and records computed styles in Wee-Builder style keys. */
(() => {
	const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'HEAD', 'IFRAME', 'CANVAS', 'VIDEO', 'AUDIO', 'OBJECT']);
	const px = (v) => (v && v !== '0px' && v !== 'normal' && v !== 'auto' ? v : '');
	const sides = (cs, pre) => ['Top', 'Right', 'Bottom', 'Left'].map((s) => cs[pre + s]);
	const box4 = (a) => (a.every((v) => v === '0px') ? null : { top: a[0], right: a[1], bottom: a[2], left: a[3] });
	const border = (cs, side) => (parseFloat(cs['border' + side + 'Width']) > 0 && cs['border' + side + 'Style'] !== 'none' ? cs['border' + side + 'Width'] + ' ' + cs['border' + side + 'Style'] + ' ' + cs['border' + side + 'Color'] : '');
	const clear = (c) => !c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
	const family = (f) => (f || '').split(',')[0].replace(/["']/g, '').trim();
	const INLINE = new Set(['A', 'SPAN', 'STRONG', 'B', 'EM', 'I', 'BR', 'SMALL', 'U', 'MARK', 'CODE', 'SUP', 'SUB', 'ABBR']);
	const clean = (el) => {
		const c = el.cloneNode(true);
		c.querySelectorAll('*').forEach((n) => { [...n.attributes].forEach((a) => { if (!(n.tagName === 'A' && a.name === 'href')) n.removeAttribute(a.name); }); });
		return c.innerHTML.trim();
	};
	const style = (el, cs, pcs) => {
		const s = {};
		const put = (k, v) => { if (v !== '' && v != null) s[k] = v; };
		put('color', cs.color !== (pcs && pcs.color) ? cs.color : '');
		put('fontSize', cs.fontSize !== (pcs && pcs.fontSize) ? cs.fontSize : '');
		put('fontWeight', cs.fontWeight !== (pcs && pcs.fontWeight) ? cs.fontWeight : '');
		put('fontFamily', family(cs.fontFamily) !== family(pcs && pcs.fontFamily) ? family(cs.fontFamily) : '');
		put('lineHeight', cs.lineHeight !== (pcs && pcs.lineHeight) && cs.lineHeight !== 'normal' ? (parseFloat(cs.lineHeight) / parseFloat(cs.fontSize)).toFixed(2).replace(/\.?0+$/, '') : '');
		put('letterSpacing', px(cs.letterSpacing) !== px(pcs && pcs.letterSpacing) ? px(cs.letterSpacing) : '');
		put('textAlign', cs.textAlign !== (pcs && pcs.textAlign) && cs.textAlign !== 'start' ? cs.textAlign : '');
		put('textTransform', cs.textTransform !== 'none' && cs.textTransform !== (pcs && pcs.textTransform) ? cs.textTransform : '');
		if (!clear(cs.backgroundColor)) s.backgroundColor = cs.backgroundColor;
		if (cs.backgroundImage && cs.backgroundImage !== 'none') s.backgroundImage = cs.backgroundImage;
		const pad = box4(sides(cs, 'padding')); if (pad) s.padding = pad;
		const mar = box4(sides(cs, 'margin').map((v) => (v === 'auto' ? 'auto' : v)));
		if (mar) {
			// getComputedStyle resolves `auto` to pixels: recognise a centred box, and a box that fills its parent beside a side margin.
			const par = el.parentElement;
			if (par) {
				const pc = getComputedStyle(par);
				const pw = par.clientWidth - parseFloat(pc.paddingLeft) - parseFloat(pc.paddingRight);
				const w = el.getBoundingClientRect().width; const ml = parseFloat(cs.marginLeft); const mr = parseFloat(cs.marginRight);
				if (ml > 0 && Math.abs(ml - mr) < 1 && Math.abs(pw - w - ml - mr) < 2 && cs.display !== 'inline') { mar.left = 'auto'; mar.right = 'auto'; }
				else if (ml + mr > 0 && ml >= 0 && mr >= 0 && Math.abs(pw - w - ml - mr) < 2 && el.tagName !== 'IMG') s.width = 'calc(100% - ' + (ml + mr) + 'px)';
			}
			s.margin = mar;
		}
		['Top', 'Right', 'Bottom', 'Left'].forEach((d) => { const b = border(cs, d); if (b) s['border' + d] = b; });
		if (px(cs.borderRadius)) s.borderRadius = cs.borderRadius;
		if (cs.boxShadow && cs.boxShadow !== 'none') s.boxShadow = cs.boxShadow;
		if (cs.display === 'flex' || cs.display === 'inline-flex') {
			s.display = 'flex';
			put('flexDirection', cs.flexDirection !== 'row' ? cs.flexDirection : '');
			put('justifyContent', cs.justifyContent !== 'normal' && cs.justifyContent !== 'flex-start' ? cs.justifyContent : '');
			put('alignItems', cs.alignItems !== 'normal' && cs.alignItems !== 'stretch' ? cs.alignItems : '');
			put('flexWrap', cs.flexWrap !== 'nowrap' ? cs.flexWrap : '');
			put('gap', px(cs.columnGap) || px(cs.rowGap));
		}
		if (cs.display === 'grid' || cs.display === 'inline-grid') {
			s.display = 'grid';
			const tr = cs.gridTemplateColumns.split(/\s+/).filter((x) => /px$/.test(x)).map(parseFloat);
			if (tr.length) s.gridTemplateColumns = tr.every((x) => Math.abs(x - tr[0]) < 1.5) ? 'repeat(' + tr.length + ', minmax(0, 1fr))' : tr.map((x) => Math.round(x) + 'fr').join(' ');
			const rg = px(cs.rowGap); const cg = px(cs.columnGap);
			put('gap', rg && cg && rg !== cg ? rg + ' ' + cg : (rg || cg));
		}
		// Horizontal scroller / slider: keep it a nowrap scroll row.
		if (/^(auto|scroll)$/.test(cs.overflowX) && (cs.display === 'flex' || cs.display === 'inline-flex') && cs.flexDirection.indexOf('row') === 0) {
			s.overflow = cs.overflowX === cs.overflowY ? cs.overflowX : cs.overflowX + ' ' + cs.overflowY; s.flexWrap = 'nowrap';
		}
		put('maxWidth', cs.maxWidth !== 'none' ? cs.maxWidth : '');
		put('minHeight', px(cs.minHeight));
		return s;
	};
	// A link or button that looks like a button: filled or bordered, padded, short label.
	const isBtn = (e, c) => (e.tagName === 'A' || e.tagName === 'BUTTON') && e.textContent.trim().length > 0 && e.textContent.trim().length < 40 && (!clear(c.backgroundColor) || parseFloat(c.borderTopWidth) > 0) && parseFloat(c.paddingLeft) >= 8 && ![...e.children].some((ch) => /^(DIV|P|H[1-6]|UL|OL|SECTION|ARTICLE)$/.test(ch.tagName) || /^(block|flex|grid|list-item|table)$/.test(getComputedStyle(ch).display));
	const kindOf = (el, cs, kids) => {
		const t = el.tagName;
		if (t.toLowerCase() === 'svg' && el.getBoundingClientRect().width >= 10 && el.getBoundingClientRect().width <= 120) return 'icon';
		// glyph icon: an <i> or fa-/icon- classed element with no text of its own, drawn by an icon font
		if (!el.textContent.trim() && (t === 'I' || /(^|\s)(fa[a-z]?(-|\s|$)|icon-|bi-|dashicons)/.test(String((el.className && el.className.baseVal) || el.className || ''))) && el.getBoundingClientRect().width >= 8 && el.getBoundingClientRect().width <= 120 && el.getBoundingClientRect().height >= 8) return 'icon';
		if (/^H[1-6]$/.test(t) && el.textContent.trim()) return 'heading';
		if (t === 'IMG') return 'image';
		if (isBtn(el, cs)) return 'button';
		const onlyInline = kids.length > 0 && [...el.children].every((c) => INLINE.has(c.tagName) && !/^(block|flex|grid|list-item|table)/.test(getComputedStyle(c).display)) && ![...el.children].some((c) => isBtn(c, getComputedStyle(c))); // a row of buttons is a box, not text
		if (el.textContent.trim() && (el.children.length === 0 || onlyInline) && !['SECTION', 'MAIN', 'ARTICLE', 'NAV', 'HEADER', 'FOOTER', 'UL', 'OL'].includes(t)) return 'text';
		return 'box';
	};
	const kidsOf = (el) => { if (!el.shadowRoot) return [...el.children]; const out = [];
		[...el.shadowRoot.children].forEach((c) => { if (c.tagName === 'SLOT') out.push(...c.assignedElements({ flatten: true })); else if (!/^(STYLE|LINK|SCRIPT)$/.test(c.tagName)) out.push(c); });
		if (!out.length) return [...el.children]; return out; };
	const walk = (el, path, pcs) => {
		if (SKIP.has(el.tagName)) return null;
		if (!el.__lw) { el.__lw = 1; const ke = [...el.children]; const loose = [...el.childNodes].filter((x) => x.nodeType === 3 && x.nodeValue.trim());
			if (loose.length && ke.length && ke.some((c) => !INLINE.has(c.tagName)) && ke.every((c) => /^inline/.test(getComputedStyle(c).display))) {
				loose.forEach((x) => { const sp = document.createElement('span'); x.parentNode.replaceChild(sp, x); sp.appendChild(x); }); el.setAttribute('data-lw', '1');
				[...el.children].forEach((c) => { const sv = c.firstElementChild; if (/^(BUTTON|A|SPAN)$/.test(c.tagName) && !c.textContent.trim() && c.children.length === 1 && sv.tagName.toLowerCase() === 'svg') c.replaceWith(sv); }); } }
		const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
		// WordPress chrome and overlays are not page content: admin bar, skip links, screen-reader text, dialogs, fixed widgets.
		const cls = String((el.className && el.className.baseVal) || el.className || '');
		if (el.id === 'wpadminbar' || /skip-link|screen-reader-text/.test(cls) || el.getAttribute('aria-modal') === 'true' || el.getAttribute('role') === 'dialog') return null;
		if (cs.position === 'fixed' && !/^(HEADER|NAV)$/.test(el.tagName) && !el.querySelector('header,nav')) return null;
		// A closed <details> shows only its summary.
		if (el.parentElement && el.parentElement.tagName === 'DETAILS' && !el.parentElement.open && el.tagName !== 'SUMMARY') return null;
		// Collapsed content (accordion answers, closed drawers): clipped and zero high, so it is not on the page.
		if ((cs.overflowY !== 'visible' || cs.overflowX !== 'visible') && r.height < 2 && el.children.length) return null;
		const n = { p: path, tag: el.tagName.toLowerCase(), hid: cs.display === 'none' || cs.visibility === 'hidden' ? 1 : 0, r: [Math.round(r.x + scrollX), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)], d: cs.display };
		const k = kindOf(el, cs, [...el.childNodes]);
		n.k = k; n.s = style(el, cs, k === 'box' ? pcs : null);
		if (k === 'box' && el.getAttribute('data-lw')) Object.assign(n.s, { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }); // leaves keep their full typography
		// fixed-height button: no vertical padding, one line, taller than its text: the height lives in line-height
		if (k === 'button' && parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) === 0 && r.height > parseFloat(cs.fontSize) * 1.8 && r.height < parseFloat(cs.fontSize) * 5) n.s.lineHeight = Math.round(r.height) + 'px';
		if (k !== 'box' && !n.s.margin) n.s.margin = { top: '0px', right: '0px', bottom: '0px', left: '0px' }; // explicit zero: no builder default margins
		if (k === 'heading') { n.t = el.textContent.trim().replace(/\s+/g, ' '); n.lv = el.tagName[1]; const a = el.querySelector('a'); if (a) n.href = a.getAttribute('href'); }
		else if (k === 'text') { n.h = clean(el); }
		else if (k === 'button') { n.t = el.textContent.trim().replace(/\s+/g, ' '); n.href = el.getAttribute('href') || '#';
			const bi = el.querySelector('svg[data-icon], svg[class*="fa-"], i[class*="fa-"]');
			if (bi) { const fc = String((bi.className && bi.className.baseVal) || bi.className || '');
			const fn = bi.getAttribute('data-icon') || (fc.split(/\s+/).filter((x) => /^fa-/.test(x) && !/^fa-(classic|sharp|sharp-duotone|light|thin|regular|solid|duotone|brands|lg|xs|sm|xl|2xl|fw|spin|beat|fade|swap-opacity|[1-9]x|rotate-.*|flip-.*|pull-.*|border|inverse|stack.*)$/.test(x)).map((x) => x.slice(3))[0] || '');
			if (fn) { n.ic = fn; n.iv = (/fa-(thin|light|regular|solid|duotone|brands)/.exec(fc) || [])[1] || ({ fas: 'solid', far: 'regular', fab: 'brands', fal: 'light', fat: 'thin', fad: 'duotone' })[bi.getAttribute('data-prefix')] || ''; } } }
		else if (k === 'icon') { n.sz = Math.round(Math.max(r.width, r.height)); n.col = cs.color;
			const fc = String((el.className && el.className.baseVal) || el.className || '');
			const fn = el.getAttribute('data-icon') || (fc.split(/\s+/).filter((x) => /^fa-/.test(x) && !/^fa-(classic|sharp|sharp-duotone|light|thin|regular|solid|duotone|brands|lg|xs|sm|xl|2xl|fw|spin|beat|fade|swap-opacity|[1-9]x|rotate-.*|flip-.*|pull-.*|border|inverse|stack.*)$/.test(x)).map((x) => x.slice(3))[0] || '');
			if (fn) { n.ic = fn; n.iv = (/fa-(thin|light|regular|solid|duotone|brands)/.exec(fc) || [])[1] || ({ fas: 'solid', far: 'regular', fab: 'brands', fal: 'light', fat: 'thin', fad: 'duotone' })[el.getAttribute('data-prefix')] || ''; } }
		else if (k === 'image') { n.src = el.currentSrc || el.src; n.alt = el.alt || ''; n.nw = el.naturalWidth || 0; n.nh = el.naturalHeight || 0; }
		else {
			n.c = [];
			kidsOf(el).forEach((ch, i) => { const w = walk(ch, path + '.' + i, cs); if (w) n.c.push(w); });
			if (!n.c.length && el.tagName === 'SVG') return null;
			if (!n.c.length && !n.s.backgroundImage && clear(cs.backgroundColor) && !Object.keys(n.s).some((x) => /^border/.test(x))) return null;
		}
		return n;
	};
	const collapse = (n) => {
		if (!n || !n.c) return n;
		n.c = n.c.map(collapse).filter(Boolean);
		const own = ['backgroundColor', 'backgroundImage', 'padding', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderRadius', 'boxShadow', 'minHeight'];
		if (n.c.length === 1 && n.c[0].k === 'box' && !own.some((x) => n.s[x]) && !['section', 'header', 'footer', 'main'].includes(n.tag)) {
			const only = n.c[0];
			if (!n.s.margin) return only;
			if (!only.s.margin) { only.s.margin = n.s.margin; return only; } // the wrapper's margin moves to its only child
		}
		return n;
	};
	const body = document.body;
	const out = { v: 1, url: location.href, title: document.title, vw: innerWidth, theme: { bg: getComputedStyle(body).backgroundColor, color: getComputedStyle(body).color, font: family(getComputedStyle(body).fontFamily) } };
	out.root = collapse(walk(body, '0', null));
	return out;
})()
