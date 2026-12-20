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
