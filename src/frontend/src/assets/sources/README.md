# Copies of the sources

The documents the texts about estimation rely on, served by the app in case the originals move
([FR-033](../../../../../specs/008-pert-estimates/spec.md)). `features/projects/estimation/sources.ts` links them, and
always links the original too.

| File | Downloaded on 2026-12-26 from | Rights | SHA-256 |
|------|-------------------------------|--------|---------|
| `smart-robust-default-correlation-2013.pdf` | `www.iceaaonline.com/wp-content/uploads/2014/10/Smart-RobustDefaultCorrelation.pdf` | No notice in the document. The author wrote it at the US Missile Defense Agency; ICEAA publishes it for free | `a75d61676a1aa089b2bd714cb88464ce97a89ea20a797e64d72a92cb29ba72d4` |
| `gao-20-195g-cost-estimating-guide-2020.pdf` | `www.energy.gov/sites/default/files/2024-08/gao-20-195g.pdf`, because gao.gov refuses automated downloads | Work of the US government. Page xi: it "may be reproduced and distributed in its entirety without further permission from GAO" | `3da138baff731d39b2962d3ea1e3bba19415fe9b67171807d1a1492feca770a9` |
| `jorgensen-ignorance-of-confidence-levels-2014.pdf` | `cms.simula.no/sites/default/files/publications/Simula.simula.2500.pdf` | No notice in the document. The author's institute publishes it for free | `d8f909d59b2a65c51a24d1ce0b259d650f1970d053c83ac662352ff65b17d933` |

Keep the files unchanged and complete.

## Only linked

- Malcolm, Roseboom, Clark, Fazar (1959): sold by its publisher, INFORMS.
- Steve McConnell: Software Estimation (2006): a book on sale.

## Adding a document

1. Check its rights. A document that is sold, or whose notice forbids copies, is only linked.
2. Add the file here with a row above, and its `copy` in `sources.ts`.
3. Set `pagesBefore` when the text names a page and the file has pages before the printed page 1.
