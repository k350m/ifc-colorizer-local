<div align="center">
  <img src="src/logo.png" width="104" alt="PozSync logo">
  <h1>PozSync</h1>
  <p><strong>Standalone IFC recoloring &amp; construction intelligence</strong></p>
  <p>v2.2.4 Local · Single HTML · Offline · RU / EN</p>
  <p><a href="README.ru.md">Русский</a> · <a href="#run">Quick start</a> · <a href="SECURITY.md">Privacy</a> · <a href="CHANGELOG.md">Changelog</a></p>
</div>

---

PozSync is the new product name. Existing repository, Pages URL and filename `IFC_Colorizer.html` remain unchanged for compatibility.

## Keep original colors

Enable **Keep original colors of unselected objects** to recolor only the selected instances and their geometry. Other objects retain their original styles and material indices. The baseline color picker is disabled while this option is enabled. Uncheck it to apply a common baseline color as before. An empty selection in preserve mode produces an unchanged model. TRB8 export remains experimental.


## Run

**[Open the free online edition](https://k350m.github.io/ifc-colorizer-local/)** · Everything runs on your device.

Download the repository via **Code → Download ZIP**, extract the archive, and open [IFC_Colorizer.html](IFC_Colorizer.html).

Double-click **IFC_Colorizer.html** and open it in a current Chrome or Edge browser. No internet, installation, server, Python, npm, or account is required. There is no installable web-app mechanism or app cache. The single HTML file is portable.

## Workspaces

| Workspace | Capabilities |
| --- | --- |
| Coloring | Color groups, marks, instances and GUIDs; preflight checks |
| Project | IFC schema, metadata, object types, quantities and mark register |
| Instances | GUID, original and generated instance labels, coordinates |
| Register & links | Assemblies, parts, fasteners, materials, properties and recorded IFC relationships |
| Report | Matches, missing or ambiguous requests and actual recoloring results |

Local CSV/XLSX import and IFC/TRB8/CSV/XLSX export are supported. Both the interface and exported reports can use Russian or English.

The source model remains untouched. Project data is processed in browser memory and is not transmitted over a network. Save results before closing the page.

## Precision coloring

Enter one request per line; the separator is a vertical bar.

| Input | Selection |
| --- | --- |
| `DEMO-B01` | All copies of the mark |
| `DEMO-B01/001` | One specific instance |
| `DEMO-B01 \| 3` | First 3 unassigned copies in the selected order |
| `DEMO-B01 \| 6-7/B-C \| 3` | Up to 3 copies in the exact recorded grid bay |
| `DEMO-B01 \| 6+B` | All copies with both axis labels |

Use the actual letter alphabet and location code from the model. The optional Excel import columns accept axes and quantity. If none of a mark's copies has usable axis information, a request with quantity falls back to sequential selection. If known axes don't match, the program does not silently select elsewhere. Shortfalls and the selection method are reported; quantity groups do not reuse already assigned instances. Explicit overlapping colors remain a pre-export conflict.

Recorded location codes are used first. For IFC straight IfcGrid polylines, the placement-origin tolerance is 50 mm (for known metre-based units). This is not a full geometric intersection or bay solver.

## Installed-list reconciliation

For an installation register, choose **Assemblies** as the object scope, then import the **base mark** (not a generated instance suffix), optional axes and the installed quantity. If each row represents a single installed object, use **one row = one instance**. Repeated marks with the same axis are summed; rows with different axes remain separate. Zero quantities are skipped and invalid quantities block import. Exact GUID/instance requests are reserved before quantity allocation. Contradictory colors on shared geometry and duplicate IFC GUIDs block affected exports. Review the first data row before importing (CSV preserves blank rows). Quantity requests are additive; selecting no quantity and disabling row counting intentionally selects all matching copies.

The report shows selected and remaining unique instances, quantity coverage and shortfalls. Unselected model instances are not errors: they may represent work not yet installed. If location evidence is absent, sequential selection is deterministic, but cannot prove which physical duplicate was installed. Use real axis codes or GUIDs for that.

## TrimBIM support — experimental

The app recognizes IFC-derived **TRB8** binaries with the tested layout, reads objects, location codes, marks, assembly/spatial relationships and supported property values, and edits per-geometry material indices. The result is a single **.trb** with its original geometry and property data, not a renamed IFC. TRB8 is proprietary; other versions/dialects may be rejected. Unsupported property types are omitted from the report. Property targets are resolved by object ID and checked against available GUID properties. Repeated records sharing the same nonzero GUID, type, mark and axes are indexed as one instance; all matching geometric copies are colored. Inconsistent identity data blocks affected requests. TRB defaults to assembly scope if assemblies exist. Raw records and logical counts are distinguished. Visual appearance must be verified in Trimble Connect. Native IFC export from a TRB binary is not implemented; use the original IFC when IFC output is required. No online conversion or upload is used.

## Source and build

```text
IFC_Colorizer.html       Ready-to-use standalone app
src/index.template.html Interface template
src/styles.css          Styling
src/ifc-engine.js       STEP parser, object index, style processing
src/selection.js        Axis codes and quantity rules
src/trb-engine.js       Experimental TRB8 reader/material writer
src/spreadsheets.js     CSV/XLSX import and export
src/inventory.js        IFC inventory and relationships
src/app.js              UI state, localization and orchestration
src/logo.png            Embedded application logo
build.py                Single-file HTML builder
tests.cjs               Regression tests
```

Rebuild after editing the source with Python 3:

```bash
python3 build.py
```

Run tests with Node.js 20+:

```bash
node tests.cjs
```

**Quality checks:** run `node tests.cjs` after rebuilding with `python3 build.py`. Inputs are synthetic; transparency and material-index checks are structural, not viewer acceptance. The application does not guarantee title-specific selection without explicit unique identifiers or sufficient axis data.

## Boundaries

STEP IFC2X3, IFC4, IFC4X1–IFC4X3 are supported. Computed instance numbers must be verified by GUID/coordinates. Assembly membership, fasteners and proximity do not prove physical connectivity. Some unsupported geometry may be partly styled or remain unchanged; verify the export report and target IFC viewer. The 700 MB input guard is not a guaranteed device capacity.

No real project models, spreadsheets, credentials or personal information are included. No public license is granted.
