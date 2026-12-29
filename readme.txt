=== WeellooW ===
Contributors: 1hotdesigns
Requires at least: 7.0
Tested up to: 7.0
Requires PHP: 8.1
Stable tag: 1.0.13
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A lightweight classic theme that pairs with the Wee-Builder plugin. It works with core blocks alone.

== Description ==

A lightweight classic theme that pairs with the Wee-Builder plugin. It works with core blocks alone.

WeellooW is part of the WeellooW family: WeellooW (theme), Wee-Builder (builder), Wee-Builder Pro, Wee-Core and Wee-White-Label.

== Installation ==

1. Upload the theme folder to `/wp-content/themes/`.
2. Activate it in the WordPress admin.

== Changelog ==

= 1.0.13 =
* Author is now 1HotDesigns (1hotdesigns.com) in the theme header and the readme.

= 1.0.12 =
* Tests: the licence check reads style.css.

= 1.0.11 =
* Editor: shop buttons drawn in Wee-Builder have the same button class as on the page.

= 1.0.10 =
* Shop and product pages keep the "Skip to content" link (patch 1294).
* WooCommerce buttons, notices and styles look as they did before the theme became classic (patches 1291, 1292).
* WeellooW is now a classic theme: no Site Editor. The admin bar's "Edit Live" opens the layout sections and builder design that draw the page on screen.
* A header's own margin settings win over the theme's default header column margins.

= 1.0.9 =
* Header columns get 20px top and bottom margins unless set, so the logo never sits on the header edge.

= 1.0.8 =
* Recon capture script (scripts/recon/extract.js): a link or span that is bold inside lighter text is kept as <strong>, and a text with a link records the link colour (patches 1170, 1171).

= 1.0.7 =
* Sync recon extract.js with Pro, refresh lockfile

= 1.0.6 =
* Mobile Menu typography box in Options (font, variant, size, line height, letter spacing, text transform, colour).
* Options Save bars match Avada (top and bottom).
* Audit command (scripts/audit.command): checks repo versions, stray files, patch numbers and changelogs, every WeellooW admin screen and its links, and that the editor shows the same page as the front end for each template.

= 1.0.5 =
* Theme declares HTML5 markup support (search form, comment form and list, gallery, caption, style and script tags), so core output uses current markup.
* Release zips are named with the version and saved in ~/Desktop/wee-zip (scripts/release.py).

= 1.0.4 =
* Recon capture script (scripts/recon/extract.js): clipped and closed-details content skipped, auto-centred margins, scrolling-row detection and natural image size.

= 1.0.3 =
* Theme matches the Pop starter kit at desktop, tablet and mobile; slider cards read the Active slide colours.
* Per-page header and footer template choice in Page Options.

= 1.0.2 =
* Pop kit now matches the reference site 1:1 at desktop, tablet and mobile (home, pricing and features pages).
* Header navigation links keep their own padding and line height.

= 1.0.1 =
* Builder elements wiring

= 1.0.0 =
* First Version.
* Block theme (full-site editing) with theme.json: primary, secondary, foreground and background colour palette, 720px content and 1200px wide layout, appearance tools enabled.
* Templates: index, single, page, archive, search and 404.
* Template parts: header and footer.
* Works with core blocks alone; pairs with the Wee-Builder plugin.
* Admin notice suggesting Wee-Builder when it is not active (shown only to users who can install plugins).
* Requires WordPress 7.0 and PHP 8.1.
* PHPUnit tests for the theme and the plugin prompt.
