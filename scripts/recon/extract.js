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
	// 1108: drops screen-reader-only descendants (absolute and about 1px, or clipped) from a clone of el.
	const stripSr = (el, c) => {
		const live = [...el.querySelectorAll('*')];
		const twin = [...c.querySelectorAll('*')];
		live.forEach((n, i) => {
			const cs = getComputedStyle(n);
			const r = n.getBoundingClientRect();
			const abs = cs.position === 'absolute' || cs.position === 'fixed';
			if (abs && ((r.width <= 2 && r.height <= 2) || (cs.clip && cs.clip !== 'auto' && cs.clip !== 'rect(auto, auto, auto, auto)') || (cs.clipPath && cs.clipPath !== 'none' && r.width <= 2))) twin[i].setAttribute('data-wee-sr', '1');
		});
		c.querySelectorAll('[data-wee-sr]').forEach((n) => n.remove());
		return c;
	};
	const plain = (el) => stripSr(el, el.cloneNode(true)).textContent.trim().replace(/\s+/g, ' ');
	const clean = (el) => {
		const c = el.cloneNode(true);
		// 1170: a link or span that is bold inside text that is not keeps its weight as <strong>.
		const wt = (n) => parseInt(getComputedStyle(n).fontWeight, 10) || 400;
		const ls = [...el.querySelectorAll('*')]; const tw = [...c.querySelectorAll('*')];
		ls.forEach((n, i) => { if ((n.tagName === 'A' || n.tagName === 'SPAN') && n.parentElement && wt(n) >= 600 && wt(n.parentElement) < 600 && !n.closest('strong,b') && tw[i]) tw[i].setAttribute('data-wee-b', '1'); });
		stripSr(el, c);
		c.querySelectorAll('[data-wee-b]').forEach((n) => { const s = document.createElement('strong'); while (n.firstChild) s.appendChild(n.firstChild); n.appendChild(s); });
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
		put('whiteSpace', (cs.whiteSpace === 'nowrap' || cs.whiteSpace === 'pre-wrap') && cs.whiteSpace !== (pcs && pcs.whiteSpace) ? cs.whiteSpace : ''); // 1123
		put('overflowWrap', (cs.overflowWrap === 'anywhere' || cs.overflowWrap === 'break-word') && cs.overflowWrap !== (pcs && pcs.overflowWrap) ? cs.overflowWrap : ''); // 1123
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
				const pcr = par.getBoundingClientRect(); // 1137: flex item pushed to the row end by margin-left:auto.
				if (/flex/.test(pc.display) && !/column/.test(pc.flexDirection) && ml > 8 && mr < 1 && Math.abs(el.getBoundingClientRect().right - (pcr.right - parseFloat(pc.paddingRight) - parseFloat(pc.borderRightWidth))) < 2) mar.left = 'auto';
				else if (ml > 0 && Math.abs(ml - mr) < 1 && Math.abs(pw - w - ml - mr) < 2 && cs.display !== 'inline') { mar.left = 'auto'; mar.right = 'auto'; if (cs.maxWidth === 'none' && w < pw - 2 && w > 0) s.maxWidth = Math.round(w) + 'px'; } // 1126: keep the centred width.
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
		// 1163: a box that clips sideways while something inside sticks out keeps the clip.
		if (/^(hidden|clip)$/.test(cs.overflowX) && !s.overflow && el.children.length) {
			const bb = el.getBoundingClientRect();
			if ([...el.querySelectorAll('*')].some((c) => { const b = c.getBoundingClientRect(); return b.width > 0 && (b.left < bb.left - 2 || b.right > bb.right + 2); })) s.overflow = 'hidden';
		}
		put('maxWidth', cs.maxWidth !== 'none' ? cs.maxWidth : '');
		put('minHeight', px(cs.minHeight));
		if (pcs && /grid/.test(pcs.display) && cs.aspectRatio && cs.aspectRatio !== 'auto') put('minHeight', Math.round(el.getBoundingClientRect().height) + 'px'); // 1135: an aspect-ratio grid cell keeps its measured height.
		if (!el.children.length && !(el.textContent || '').trim() && !/^(IMG|SVG|HR|BR|INPUT|PICTURE|CANVAS|VIDEO|IFRAME|TEXTAREA|SELECT|SOURCE)$/.test(el.tagName) && !/^inline(?!-)/.test(cs.display) && !parseFloat(cs.minHeight) && cs.position !== 'absolute' && cs.position !== 'fixed') { const eh = Math.round(el.getBoundingClientRect().height); if (eh >= 8) put('minHeight', eh + 'px'); } // 1153: not for absolute or fixed layers. 1144: an empty box keeps the height its own CSS gave it.
		{ const md = [...el.children].find((c) => /^(VIDEO|CANVAS|IFRAME)$/.test(c.tagName) && getComputedStyle(c).position !== 'absolute' && c.getBoundingClientRect().height >= 8); if (md && !parseFloat(cs.minHeight) && !s.minHeight) put('minHeight', Math.round(md.getBoundingClientRect().height) + 'px'); } // 1156: a skipped video, canvas or iframe leaves its height behind.
		if (el.children.length && cs.position !== 'absolute' && cs.position !== 'fixed' && !s.minHeight && !parseFloat(cs.minHeight) && [...el.children].every((c) => /^(absolute|fixed)$/.test(getComputedStyle(c).position) || getComputedStyle(c).display === 'none') && el.getBoundingClientRect().height >= 8) put('minHeight', Math.round(el.getBoundingClientRect().height) + 'px'); // 1159: no in-flow content, the box keeps the height it had.
		{ const bb = el.getBoundingClientRect(); const filled = !clear(cs.backgroundColor) || parseFloat(cs.borderTopWidth) > 0; if (el.children.length && filled && bb.width >= 24 && bb.width <= 120 && Math.abs(bb.width - bb.height) <= 2 && /flex/.test(cs.display) && !el.textContent.trim() && !s.minHeight) { put('width', Math.round(bb.width) + 'px'); put('minHeight', Math.round(bb.height) + 'px'); put('flexShrink', '0'); } } // 1161: a square badge keeps its CSS size.
		// /*1090*/ absolute boxes inside a card leave the flow: record where they sit in the card.
		const card = (e) => { const b = e.getBoundingClientRect(); return b.width < innerWidth * 0.9 && b.height < 700; };
		if (cs.position === 'absolute' && el.parentElement) {
			let op = el.parentElement; while (op && op !== document.body && getComputedStyle(op).position === 'static') op = op.parentElement;
			const layer = !el.children.length && !(el.textContent || '').trim(); // 1154: an empty decorative layer, any size of parent.
			if (op && op !== document.body && op !== document.documentElement && (card(op) || layer)) {
				const r = el.getBoundingClientRect(); const o = op.getBoundingClientRect(); const ops = getComputedStyle(op);
				s.position = 'absolute';
				if (layer) { s.width = Math.round(r.width) + 'px'; s.height = Math.round(r.height) + 'px'; s.pointerEvents = 'none'; } // 1154
				s.top = Math.round(r.top - o.top - parseFloat(ops.borderTopWidth)) + 'px';
				s.left = Math.round(r.left - o.left - parseFloat(ops.borderLeftWidth)) + 'px';
			}
		} else if (cs.position === 'relative' && (card(el) || [...el.querySelectorAll('*')].some((c) => !c.children.length && !(c.textContent || '').trim() && getComputedStyle(c).position === 'absolute')) && [...el.querySelectorAll('*')].some((c) => getComputedStyle(c).position === 'absolute')) { // 1154: a parent of decorative layers.
			s.position = 'relative';
			const pr = el.getBoundingClientRect(); // 1155: a layer that leaves its parent is clipped there.
			if ([...el.querySelectorAll('*')].some((c) => { if (c.children.length || (c.textContent || '').trim() || getComputedStyle(c).position !== 'absolute') return false; const b = c.getBoundingClientRect(); return b.left < pr.left - 1 || b.right > pr.right + 1; })) s.overflow = 'hidden';
		}
		return s;
	};
	// A link or button that looks like a button: filled or bordered, padded, short label.
	const isBtn = (e, c) => (e.tagName === 'A' || e.tagName === 'BUTTON') && e.textContent.trim().length > 0 && e.textContent.trim().length < 40 && (!clear(c.backgroundColor) || parseFloat(c.borderTopWidth) > 0) && parseFloat(c.paddingLeft) >= 8 && ![...e.children].some((ch) => /^(DIV|P|H[1-6]|UL|OL|SECTION|ARTICLE)$/.test(ch.tagName) || (/^(block|flex|grid|list-item|table)$/.test(getComputedStyle(ch).display) && ch.tagName.toLowerCase() !== 'svg' && ch.tagName !== 'I')); // 1109: an icon is blockified inside a flex link.
	// 1113: a short link whose only element child is one Font Awesome svg, itself or as the only child of el.
	const linkIcon = (el) => { const a = el.tagName === 'A' ? el : (el.children.length === 1 && el.children[0].tagName === 'A' ? el.children[0] : null); if (!a) return false; const t = a.textContent.trim(); return t.length > 0 && t.length < 40 && a.children.length === 1 && a.children[0].tagName.toLowerCase() === 'svg' && !!a.children[0].getAttribute('data-icon'); };
	const kindOf = (el, cs, kids) => {
		const t = el.tagName;
		if (t.toLowerCase() === 'svg' && el.getBoundingClientRect().width >= 10 && el.getBoundingClientRect().width <= 120) return 'icon';
		// glyph icon: an <i> or fa-/icon- classed element with no text of its own, drawn by an icon font
		if (!el.textContent.trim() && (t === 'I' || /(^|\s)(fa[a-z]?(-|\s|$)|icon-|bi-|dashicons)/.test(String((el.className && el.className.baseVal) || el.className || ''))) && el.getBoundingClientRect().width >= 8 && el.getBoundingClientRect().width <= 120 && el.getBoundingClientRect().height >= 8) return 'icon';
		if (/^H[1-6]$/.test(t) && el.textContent.trim()) return 'heading';
		if (t === 'IMG') return 'image';
		if (isBtn(el, cs)) return 'button';
		const onlyInline = kids.length > 0 && [...el.children].every((c) => INLINE.has(c.tagName) && !/^(block|flex|grid|list-item|table)/.test(getComputedStyle(c).display)) && ![...el.children].some((c) => isBtn(c, getComputedStyle(c))) && !linkIcon(el); // a row of buttons is a box, not text; 1113: so is a link that ends in an icon
		if (el.textContent.trim() && (el.children.length === 0 || onlyInline) && !['SECTION', 'MAIN', 'ARTICLE', 'NAV', 'HEADER', 'FOOTER', 'UL', 'OL'].includes(t)) return 'text';
		return 'box';
	};
	const kidsOf = (el) => { if (!el.shadowRoot) return [...el.children]; const out = [];
		[...el.shadowRoot.children].forEach((c) => { if (c.tagName === 'SLOT') out.push(...c.assignedElements({ flatten: true })); else if (!/^(STYLE|LINK|SCRIPT)$/.test(c.tagName)) out.push(c); });
		if (!out.length) return [...el.children]; return out; };
	const walk = (el, path, pcs) => {
		if (SKIP.has(el.tagName)) return null;
		if (!el.__lw) { el.__lw = 1; const ke = [...el.children]; const loose = [...el.childNodes].filter((x) => x.nodeType === 3 && x.nodeValue.trim());
			if (loose.length && ke.length && ke.some((c) => !INLINE.has(c.tagName) || getComputedStyle(c).position === 'absolute') && ke.every((c) => /^inline/.test(getComputedStyle(c).display) || getComputedStyle(c).position === 'absolute')) { // 1136: bare text beside an absolutely placed bullet icon.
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
		if (k === 'box' && el.tagName === 'A') n.href = el.getAttribute('href') || ''; // 1107: link box keeps its target.
		if (k === 'box' && el.getAttribute('data-lw')) Object.assign(n.s, { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', flexWrap: r.height <= (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5) * 1.6 ? 'nowrap' : 'wrap' }); // leaves keep their full typography; 1129: one line stays one line
		// fixed-height button: no vertical padding, one line, taller than its text: the height lives in line-height
		if (k === 'button' && parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) === 0 && r.height > parseFloat(cs.fontSize) * 1.8 && r.height < parseFloat(cs.fontSize) * 5) n.s.lineHeight = Math.round(r.height) + 'px';
		if (k !== 'box' && !n.s.margin) n.s.margin = { top: '0px', right: '0px', bottom: '0px', left: '0px' }; // explicit zero: no builder default margins
		if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') n.ph = (el.getAttribute('placeholder') || el.getAttribute('aria-label') || '').slice(0, 80); // 1122: field placeholder; 1132: kept outside the else-if chain.
		if (k === 'heading') { n.t = plain(el); n.lv = el.tagName[1]; const a = el.querySelector('a'); if (a) n.href = a.getAttribute('href'); }
		else if (k === 'text') { n.h = clean(el); const la = el.querySelector('a[href]'); if (la) n.lc = getComputedStyle(la).color; /* 1170, 1171: always, the theme link colour must not win */ if (pcs && pcs.display === 'flex' && r.width < 400 && r.height <= (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5) * 1.6 && !n.s.whiteSpace) n.s.whiteSpace = 'nowrap'; } // 1130: a one-line flex item stays on one line.
		else if (k === 'button') { n.t = plain(el); n.href = el.getAttribute('href') || '#';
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
			if (n.c.length && (/flex|grid|flow-root/.test(cs.display) || (pcs && /flex|grid/.test(pcs.display)) || cs.overflowX !== 'visible' || cs.overflowY !== 'visible') && !parseFloat(cs.paddingBottom) && !parseFloat(cs.borderBottomWidth)) { const pb = r.y + scrollY + r.height; n.c.forEach((c) => { const mb = c.s && c.s.margin && parseFloat(c.s.margin.bottom); if (mb > 0 && c.r[1] + c.r[3] >= Math.round(pb) - 1) c.s.margin.bottom = '0px'; }); } // 1133: a flush bottom margin takes no space.
			if (!n.c.length && el.tagName !== 'SVG' && !n.hid && r.width >= 120 && r.height >= 120 && pcs && /flex|grid/.test(pcs.display) && el.querySelector('svg')) { n.sp = 1; return n; } // 1125: an empty illustration column keeps its place in the row.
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
