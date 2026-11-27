# dsh-chemical-structure-editor

[简体中文](README.md) | **English**

A DSH (DeepSeek Harness) plugin that adds a **chemical structure editor** panel to the left rail. Draw small molecules, paste a SMILES string to build a 2D structure, load V2000 molfiles, inspect descriptors, and hand the structure to the agent as a prompt.

![The editor with a drawn molecule, its property panel and a compound library](docs/preview.svg)

## Where it lives

**Left rail → benzene icon** (order 14, beside the other science panels such as Rosalind and the Protein workbench). The entry opens a main panel; it needs no session.

## What it does

- **Draw**: click to place an atom, drag from an atom to draw a bond (direction snapped to 30°, length to 0.25 bond), click a bond to cycle single → double → triple. The element palette applies to new atoms and to the current selection; the bond-order buttons apply to bonds between selected atoms.
- **Rings**: benzene, cyclohexane, cyclopentane, pyridine and naphthalene. A ring stamps centred on empty canvas, fuses onto a clicked bond (with valence checking), or shares a clicked atom.
- **Edit**: select and drag atoms, Delete removes the selection, undo/redo with ⌘Z / ⇧⌘Z (Ctrl+Z / Ctrl+Y also work), wheel zoom, fit, and "Clean up" to recompute a 2D layout. Select atoms and use the charge chips to raise or lower their formal charge, or the element/bond chips to retarget them.
- **Keyboard**: Tab to the canvas, Enter places an atom at the centre, the arrow keys pan, and `+` / `-` zoom.
- **Build from SMILES**: the bar above the canvas takes a SMILES string (or a molfile) and draws it immediately — press Enter or **Build structure**. Errors are reported inline, and the current drawing is kept.
- **Import**: paste a SMILES string or a V2000 molfile (SDF records end at `$$$$`). Aromatic SMILES is Kekulised. Stereochemistry (`@`, `/`, `\`, molfile wedges) is dropped, and the panel warns you when an input carried it; the copied prompt then says so too.
- **Properties**: Hill formula, molecular weight, exact (monoisotopic) mass, heavy atoms, bonds, ring count and sizes, rotatable bonds, H-bond donors and acceptors, formal charge, and valence warnings.
- **Export**: SMILES, molfile, a standalone SVG, and a **prompt block** with the SMILES and descriptors to paste into the chat composer. Copy uses the browser clipboard; downloads write `.mol` and `.svg` files.
- **Library**: 45 example molecules with inline thumbnails in three groups — common molecules, drugs, and natural products — plus structures you save (the 60 newest are kept, and deleting asks first). The current structure, the library and the stereo warning persist in `localStorage` under `dsh-chemical-structure-editor:v1`.

Everything is computed locally in the page. Nothing is sent to a model unless you paste the copied prompt yourself.

## Compared with open-source editors

The interaction model follows established open-source chemistry editors: [Ketcher](https://github.com/epam/ketcher) (Apache-2.0) and [JSME](https://jsme-editor.github.io/) (BSD-3) for drawing conventions, [RDKit](https://www.rdkit.org/) (BSD-3) for SMILES/molfile semantics. This plugin ships no third-party code: the SMILES reader/writer, V2000 molfile reader/writer, Kekulization, ring perception, 2D layout and descriptor calculation are implemented in `src/core/` so the panel stays self-contained and compatible through the two standard exchange formats.

## Install

1. Clone or download this repository.
2. In DSH open **Plugins → Add plugin** and pick this directory, or install the local directory through your profile's plugin manager.
3. Refresh the page; the benzene icon appears in the left rail.

The built `client.js` ships with the repository, so installation needs no build step; rebuild only after changing the source. Verified on the DSH desktop profile with a DSH version that supports Web client plugins.

## Limitations

- Stereochemistry (wedges, chirality) and reactions are not modelled; stereo input is dropped with a visible warning.
- Aromatic rings are drawn in their Kekulé form.
- Bridged ring systems may be drawn approximately; some large molecules or complex fused systems may need a manual "Clean up".
- Molfile support is V2000 read/write only; V3000 is rejected with a message.
- Charges are written with `M  CHG` and read from both `M  CHG` and the atom-block charge codes; isotopes are read and written with `M  ISO` and kept in SMILES, though the canvas shows only the element symbol.
- All data stays in the browser (`localStorage`); nothing is uploaded.

## Development

```sh
node scripts/build.mjs     # inline src/core + src/client into client.js
node test/core.test.mjs    # chemistry core: parsing, properties, layout
node test/client.test.mjs  # module registration, scene, ring stamping, exports
node test/bundle.test.mjs  # package manifest, icon, detail resources
```

Source layout: `src/core/*.mjs` is plain, testable chemistry; `src/client/*.js` is inlined into the single Client module the Web page loads.

## License

MIT, see [LICENSE](LICENSE).
