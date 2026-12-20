<div align="center">
  <img src="src/logo.png" width="104" alt="IFC Colorizer logo">
  <h1>IFC Colorizer</h1>
  <p><strong>Standalone IFC recoloring &amp; construction intelligence</strong></p>
  <p>v2.1 Local · Single HTML · Offline · RU / EN</p>
  <p><a href="README.ru.md">Русский</a> · <a href="#run">Quick start</a> · <a href="SECURITY.md">Privacy</a> · <a href="CHANGELOG.md">Changelog</a></p>
</div>

---

## Run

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

Local CSV/XLSX import and IFC/CSV/XLSX export are supported. Both the interface and exported reports can use Russian or English.

The source IFC remains untouched. Project data is processed in browser memory and is not transmitted over a network. Save results before closing the page.

## Source and build

```text
IFC_Colorizer.html       Ready-to-use standalone app
src/index.template.html Interface template
src/styles.css          Styling
src/ifc-engine.js       STEP parser, object index, style processing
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

## Boundaries

STEP IFC2X3, IFC4, IFC4X1–IFC4X3 are supported. Computed instance numbers must be verified by GUID/coordinates. Assembly membership, fasteners and proximity do not prove physical connectivity. Some unsupported geometry may be partly styled or remain unchanged; verify the export report and target IFC viewer. The 700 MB input guard is not a guaranteed device capacity.

No real project models, spreadsheets, credentials or personal information are included. No public license is granted.
