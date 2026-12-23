# 2.2.4 Local

- Rebrand the free standalone edition to PozSync. The existing repository, Pages URL and HTML filename remain compatible.
- Update Russian and English documentation and the application identity. No PWA or commercial 3D features added.

# 2.2.3 Local

- Fix exact-vs-quantity allocation priority and duplicate IFC GUID ambiguity; reject conflicting colors on overlapping geometry before output.
- Preserve explicit IFC transparency and indexed face opacity when applying colors; avoid adding an opaque override to unstyled mapped items.
- Harden spreadsheet parsing: quoted delimiters, physical blank rows, invalid quantities/encodings, reused columns and failed-sheet state. Do not silently skip a numeric first data row.
- Correct native TRB8 output labels, partial matching, target-color counts including baseline matches, and unavailable connection information.
- Expand synthetic regression tests; preserve dependency-free offline single HTML. TRB8 remains experimental, independent viewer acceptance is still required.

# 2.2.2 Local

- Optional original-color preservation for IFC and experimental TRB8; only selected geometry is recolored.
- Preserve shared source geometry/styles and original TRB material indices; empty selection is an exact no-op.
- RU/EN controls, instance and export reports, and regression coverage.

# 2.2.1 Local

- Fixed TRB8 descriptors and property association by object ID; validate available GUID properties against binary UUIDs.
- Group consistent repeated GUID records as one selectable instance, recolor every geometric copy, and block affected requests when identity data conflicts.
- Excel installation-register import sums repeated mark/axis quantities; optional one-row-per-instance mode, quantity validation and preview.
- Report remaining instances, quantity coverage, shortages and raw record counts separately from unique instances.
- Default to assembly scope for TRB models containing assemblies; derive assembly coordinates from geometry-bearing descendants.
- Native TRB8 export was re-read and material indices checked locally. Viewer compatibility remains experimental; no TRB-to-IFC conversion.

# 2.2 Local

- Added quantity-limited selection, deterministic allocation across color groups, and explicit shortage reporting.
- Added location-code and axis intersection criteria, IFC straight-grid lookup, and sequential fallback when a mark has no axis data.
- Added optional Excel axis and quantity columns; selection method and counts in reports.
- Experimental IFC-derived TRB8 import and native binary material export, validated against a local real model without including its contents.
- Preserved single-file HTML and local-only processing. TRB-to-IFC conversion is not provided.

# 2.1 Local

- Created a self-contained HTML edition with the complete existing five-workspace functionality.
- Removed install mechanism, manifest, service-worker code and offline application cache.
- Embedded all interface assets, CSS and JavaScript.
- Preserved modular source for future edits and a deterministic Python build script.
- Adapted dependency-free regression tests to the standalone format.
- No project files or personal data included.
