# Changelog

StartDock is built in slices. Versions before 0.3.0 were never tagged or published; they are listed so the history reads in order.

## Unreleased

- **Apps panel**: the Apps tile opens StartDock's own panel instead of Omarchy's menu: a search pill, chips for the kinds of app, a first row of the dock's apps and every installed app in a scrolling grid of seven columns, in the dock's glass and with the dock's icon plates (type to search, arrows, Return, Tab, Escape; a click off the panel closes it). `omarchy-shell io.github.bmaltais.startdock apps` toggles it.
- **Apps panel size**: the panel is about 0.8 of its first size (40% of a 1920 px screen's width and 50% of its height; icon 2.9% of the width, 36 to 64 px) and its text is smaller still (`Applications` 2.8% of the panel's width, chips and labels 1.7%, at least 11 px).
- **Apps panel size, again**: a further 0.8 (30% of a 1920 px screen's width and 40% of its height: icon 2.1% of the width, about 41 px, 24 to 64 px). The text follows the icon but never goes under 14 px (`Applications`) and 12 px (chips, labels), so on a small panel it is relatively larger.
- **`appsScale`** (50 to 150, percent, default 100): the Apps panel's size against that default (`startdock-set appsScale 80`, `startdock-set reset appsScale`). It multiplies the icon before the 24 to 64 px limits; the text minimums stay.
- **`appsSearchScale`** (50 to 150, percent, default 100): the Apps panel's search area (the pill, `Applications`, the magnifier, the chips) on its own, at the size of #6 by default, and `appsScale` is now only the icon area (icons, grid, labels, panel: back to the 2.35% icon, about 45 px at 1920 px).
- **Apps panel proportions**: measured again on macOS 27 captures and set as shares of the panel's width: corners 3.7% (were 5.7%), pill 62% x 9.6% and following the panel (it no longer stays fixed when `appsScale` changes; `appsSearchScale` multiplies it), a panel 13.2 icons wide and 0.6 of its width tall, chips with tighter padding and a gap under them, and a thinner scrollbar (1% of the width).
- **Menu and Apps panel shadow**: no more dense band with a hard edge under and beside the panel over a light window. Hyprland blurred the backdrop wherever the shadow's alpha passed the layer rule's `ignore_alpha` (0.06), a smeared band cut at that threshold; the menu's and the Apps panel's rules now use 0.5 (the panel's fill is at least 0.7), and the shadow is softer (black 0.3 dark, 0.22 light, was 0.5 and 0.3; dropped 4 px for the menu, 0.2 of an icon for the panel and the pill, was 8 and 4 px).

## 0.3.0 (2026-12-23)

- **Apps and Trash tiles** (`apps`, `trash`, both on by default): an Apps tile first (opens Omarchy's menu) and a Trash tile last, empty or full as the XDG trash is, with `Open` and `Empty Trash` (it asks a second time before it erases).
- **`bin/startdock-set`**: shows the settings in effect and changes them safely (each value checked, one atomic write of this plugin's entry only, the shell asked to reload).
- Release preparation: a public README with a settings table, `docs/GALLERY.md`, `docs/LISTING.md` (what the Omarchy plugin marketplace needs, and the checklist to make the repository public), `preview.png`, the screenshots retaken for the current dock, and `docs/FIDELITY.md` cleaned of private references and brought up to date (default size 36).
- Default tile size 36 (magnify 54).

## 0.2.0 (2026-12)

- **Right-click menu** (windows, `Options` > `Keep in Dock`, `Hide`, `Quit`), **drag to reorder** and to unpin, **separators**, **recent apps**.
- **Several screens** (`displays`: `follow` or `all`), **auto-hide**, **position** (`bottom`, `left`, `right`), the dock retuned to the measured macOS 26 Dock.

## 0.1.0 (2026-12)

- The shelf and its tiles for pinned and running apps, running dots, click to launch or focus, magnification, launch bounce and hover labels, in a dark and a light look.
