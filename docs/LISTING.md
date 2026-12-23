# Listing StartDock

How to make the repository public and list the plugin in the Omarchy plugin marketplace ([omacom/omarchy-plugin-marketplace](https://github.com/omacom/omarchy-plugin-marketplace)). Read from its `SUBMISSION.md` and `VERIFICATION.md` on 2026-12-23; the marketplace's own pages win if they differ. StartBar's release notes (`docs/agents/release.md` in its repository) are the sibling convention.

Nothing here has been done: the repository is private, no issue is filed.

## What the marketplace needs from the repository

| Requirement | StartDock |
|---|---|
| Public GitHub repository, plugin at the root | `bmaltais/startdock`, `manifest.json` at the root (private until the owner changes it) |
| `manifest.json` valid (`omarchy plugin validate .`) | yes: id `io.github.bmaltais.startdock`, version 0.3.0, kind `service`, `homepage` set |
| Root README with install **and removal** instructions | yes: Install, and `omarchy plugin remove` |
| Root licence file, external dependencies documented | `LICENSE` (MIT); README Install lists what it needs (Hyprland blur, `omarchy-menu`, `omarchy-launch-app`, `gio`, Node.js for `startdock-set`) |
| A globally unique, permanent plugin id outside `omarchy.*` | `io.github.bmaltais.startdock`. Search the marketplace for it before submitting. It can never change once listed |
| One root preview image (`preview.png`, `.jpg`, `.webp`, `.avif` or `.gif`) | `preview.png` (1600 x 900), made by `scripts/make-preview.sh` from the hero screenshots |
| Does not overwrite user configuration without consent | it writes only its own entry's `pins` (drag, `Keep in Dock`) and `~/.local/state/omarchy/startdock/recents.json`; `bin/startdock-set` writes only when run |

The marketplace's checks are for structure and compatibility, then an Automated Security Baseline (static, never runs the plugin). Findings it looks for are things like download-to-shell, unpinned external git sources, sudoers changes. StartDock runs `gio trash --empty` and `gio open <trash folder>` (argv lists, after a two-step confirmation for the first) and `omarchy-launch-app`; expect a `review-required` capability report for process launching, which a maintainer reviews. Approval is for listing and is not a security review.

## Ready-to-use entry

Category (one, exact spelling): `Desktop`. Tags (one to three): `bar`, `hyprland`, `quickshell`. Medium confidence on the category and tags: `Appearance` and the tag `launcher` are the other fair picks (the Apps tile opens Omarchy's menu). A reviewer can change them.

Issue title: `[Plugin]: StartDock`

Issue body (keep the six headings and their order, and the checklist text exactly):

```markdown
### Repository URL

https://github.com/bmaltais/startdock

### Category

Desktop

### Tags

bar, hyprland, quickshell

### Suggest a missing tag

dock

### Maintainer notes

StartDock is a macOS 26-style Dock as a shell service plugin (QML). It runs `omarchy-launch-app` to start apps, `omarchy-menu` for the Apps tile, and `gio` for the Trash tile (`Empty Trash` asks twice; argv lists, no shell strings). Its only writes are its own entry's `pins` in shell.json (through the shell's own writer) and a recents file under `~/.local/state/omarchy/startdock/`. Tested in the devkit's nested session (`npm run check`, `scripts/smoke.sh`).

### Submission checklist

- [x] The repository is public and contains installation and removal instructions.
- [x] I have documented the plugin license and any external dependencies.
- [x] I confirm that I own or have permission to submit this plugin and its preview assets.
- [x] The plugin does not overwrite user configuration without explicit consent.
- [x] I understand that approval is for listing and is not a security review.
```

To file it, after the repository is public (the owner reads the text first, as the marketplace's own guide asks of an agent, and ticks the ownership statement):

```sh
gh issue create --repo omacom/omarchy-plugin-marketplace --title "[Plugin]: StartDock" --body-file BODY.md
```

Later updates: the marketplace verifies one exact commit. Merging to `main` reaches users on their next `omarchy plugin update`, but the listing shows "Update unverified" until a "Verify or update a listed plugin" issue (template `verify-plugin.yml`, action "Verify and publish a newer upstream commit", the id, the repository URL and the full 40-character SHA of `main`) is approved.

## Checklist for making the repository public (the owner's steps)

Done in this branch: README, gallery, changelog, licence check, `preview.png`, privacy scan (below), `omarchy plugin validate`.

1. Review and merge the release-prep branch (`feat/release-prep`).
2. Tag `v0.3.0` on the merge commit if you want a release (`gh release create v0.3.0 --latest`). Nothing installs from tags: `omarchy plugin add` clones the default branch.
3. **Decide about the author email in the git history**: every commit is `Bernard Maltais <bernard@ducourier.com>`; it becomes public with the history. If you prefer not to show it, set a GitHub no-reply address and rewrite the history before going public (after that the commits cannot be taken back).
4. Make the repository public: `gh repo edit bmaltais/startdock --visibility public --accept-visibility-change-consequences`.
5. Add a description and topics: `gh repo edit bmaltais/startdock --description "A macOS 26-style Dock for the Omarchy shell" --add-topic omarchy --add-topic omarchy-plugin --add-topic hyprland --add-topic quickshell --add-topic dock --add-topic macos`.
6. Turn on "Automatically delete head branches": `gh api -X PATCH repos/bmaltais/startdock -F delete_branch_on_merge=true`.
7. Check that the first public CI run (`.github/workflows/check.yml`, the devkit's reusable workflow `v0.4.1`) is green; the devkit submodule (`bmaltais/omarchy-plugin-devkit`) is already public and the pinned commit exists there.
8. From a clean machine or folder, `omarchy plugin add https://github.com/bmaltais/startdock --enable` once, and open `docs/GALLERY.md` and the README on GitHub to check that every picture shows.
9. File the marketplace issue above.

## Privacy scan of the tracked tree (2026-12-23)

Scanned `git ls-files` (the devkit submodule excluded: it is public) and the history's file list for owner paths (`/home/<user>`, `StartFS`), the workbench path, email addresses, tokens and keys (`ghp_`, `github_pat_`, `sk-`, private-key headers, `api_key`), and for non-source files (images, binaries).

- **Found and fixed**: `docs/FIDELITY.md` named the private workbench notes (`workbench/startdock/...`), said "the owner asked" in three rows, and named the earlier "tmkos" dock; it now says the reference captures and measurement notes are third-party and private, not in this repository, and the sources legend says so. It also had a stale default (64 px; now 36). `devkit.conf` had a stale comment about the defaults.
- **Found, left in place (test data, not private)**: `/home/u/...` in two test files (a fake home); the `LICENSE` and `manifest.json` author name (the owner's name, wanted); source comments say "the owner" for the code that decides something (a design term, not a person).
- **Found, for the owner to decide**: the author email in every commit (step 3); and earlier commits of `docs/FIDELITY.md` in the history still carry the mentions fixed above (the name of a private notes file and "tmkos", no content of those notes): harmless, but only a history rewrite removes them.
- **Not found**: tokens, keys, `/home/bernard`, the workbench or StartFS paths, other emails, reference images (the history has only the plugin's own screenshots, 50 of them, made in the nested test session over the machine's default apps and a terminal listing `/usr/lib`), binaries other than those PNGs.
- **Docs that mention private reference images** (`docs/FIDELITY.md`) now say the images are not in the repository. The measurement notes quoted there are summarised in the tables.
