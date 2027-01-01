<div align="center">

# Moamon

**A little garden on your desk, and a tiny friend to grow with.**

A cozy, local-first pixel companion game for small moments between work and life.

**English** · [한국어](README.ko.md)

**30 species · 3 growth forms · 4 garden themes · Korean & English**

**Release status: private beta / public web release preparation**

</div>

![The sunny forest garden with a little Pegasus companion, Cloudlet, and its companion log](docs/screenshots/launch-preview-2026-12/forest-en.png)

*Actual game screenshot from the December 30, 2026 local review build, in quick-demo mode. The latest beta is not yet publicly available; the public repository still contains an earlier source snapshot.*

## A garden that waits for you

Moamon is a gentle companion game, inspired by the joy of meeting and caring for a small creature. Choose a mystery egg, welcome your first friend, and let little habits become memories. There is no lost streak, hunger penalty, or punishment for taking a break.

1. **Pick an egg.** Sprout, Cloud, or Twinkle: your first discovery is a surprise.
2. **Meet your friend.** Share a snack, play together, or give it a nickname.
3. **Grow together.** Spend time in the garden and unlock your companion's next form.
4. **Keep a memory.** Collect keepsakes in your journal, decorate the garden, and discover more friends whenever you feel like returning.

| Choose an egg | Meet Naru | A little memory |
| :---: | :---: | :---: |
| ![Three mystery eggs on a mobile screen](docs/screenshots/launch-preview-2026-12/eggs-en.png) | ![First hatching of Naru, a curious foal with little wings](docs/screenshots/launch-preview-2026-12/hatch-en.png) | ![First Landing memory earned during actual play](docs/screenshots/launch-preview-2026-12/memory-en.png) |

*These are screenshots captured in a mobile-sized browser, not a native mobile app or a physical-device test.*

## Grow a little, each time you come back

| Discover | Make it yours |
| --- | --- |
| **30 companions, 90 appearances** — baby, first evolution, and final form for each species. | **4 garden themes, 18 decorations** — forest, seaside, winter, or meadow, with small decorative details to place or put away. |
| **5 connected habitats** — meet six residents of each habitat to progress through the world. | **Care and memories** — gentle responses, memory encounters, a field guide, and a personal collection. |
| **15 friendship stories** — discover stories by growing and caring for companion pairs. | **Korean and English** — switch languages without starting your garden over. |

![The seaside garden theme, with an evolved Cloudlet and beach decorations](docs/screenshots/launch-preview-2026-12/sea-en.png)

*Seaside garden in the local review build. The captures use disposable quick-demo gardens with sample nicknames, not personal save files. Daylight was set for a consistent capture; the game actions and elapsed focus were real.*

### A little focus, not a daily obligation

In the review build, the first egg can hatch immediately. Later eggs take five minutes in normal mode. The first and final evolutions require 15 and 30 minutes of eligible growth time, respectively. The separate quick-demo garden uses accelerated timing for testing (15 seconds for later eggs, then 30 and 60 seconds for evolutions).

Web growth pauses when the garden is not visible. You can also just spend time with your friends after they have grown; you do not have to keep choosing new eggs.

## Your progress stays with you

- The browser game keeps progress in local site storage. There is no game account, automatic cloud sync, or requirement to upload progress.
- The regular and quick-demo gardens have separate saves. Back up the original before changing browsers, devices, or addresses. Import replaces the destination save rather than combining two gardens.
- The review build supports offline return after a successful initial load. Offline support, installation, and storage behavior depend on the browser.
- The game does not collect task content, keystrokes, or clipboard data, and has no game analytics tracker. A hosting provider may separately process connection logs. Never attach a private save file to a public issue.

## Behind the garden

The web project uses JavaScript modules, CSS, original SVG/pixel assets, browser storage, and a service worker. Its build scripts run with Node.js 22 or newer. The older public source snapshot can be inspected here; the newer review build shown above is a separate, unreleased candidate.

Development checks for the public repository:

```sh
npm test
npm run check
npm run build
```

### Verified so far

| Evidence | Scope |
| --- | --- |
| **161/161 automated tests** and source/build checks passed | December 30 local review candidate; this is not the current public GitHub branch's CI result. |
| Browser checks for hatching, care, growth, language and theming | Desktop and mobile-sized browser viewports; both languages. |
| Save/reload, backup import/export and offline return checked | Local controlled review; existing test saves retained during update/rollback rehearsals. |

The tests are engineering evidence, not a claim of full device compatibility or independent user validation. Physical Windows, Android, and iPhone testing is still a release gate. The previous macOS development build is not a general installer release.

## Where the project stands

An earlier browser alpha was published in November 2026. The current private beta is being polished for a **free web release**, initially without advertising or payments. Public availability of this newer build, final hosting, game-classification requirements, and final name/rights review are not yet confirmed.

The name of this repository is still `lorehatch`; the product is Moamon. This README is a project showcase and development update, not a release announcement or download page.

Feedback about design or functionality is welcome in [GitHub issues](https://github.com/dayainow/lorehatch/issues). Describe your platform and reproduction steps if relevant; please leave personal information and private saves out.

## Artwork and credits

Moamon uses original, code-authored pixel companion and scenery assets. The working name and artwork do not imply trademark clearance or affiliation with another game. Pretendard is used under the [SIL Open Font License](assets/fonts/OFL.txt).

This public repository has no project-wide open-source license; public access does not grant permission to redistribute its code or characters. References for the earlier presentation include [VS Code Pets](https://github.com/tonybaloney/vscode-pets), [Desktop Pet](https://github.com/Adrianotiger/desktopPet), and [PokeTokenBar](https://github.com/chattymin/PokeTokenBar).

---

<div align="center">

**One egg. One little friend. A reason to come back.**

</div>
