## MODIFIED Requirements

### Requirement: Finish runs keep each end until the sheet shows it

The editor SHALL keep one Finish-runs store over the Print, Export site and Publish job stores: each run (`pdf`, `publish`, `site`) is `rest`, `run` (percent and the store's counters; Publish also its phase, done and total), `done` or `fail`, moved only on the stores' changes. An end MUST stay after the old store expires it; a state standing in an old store before the Finish-runs store existed reads as `rest`. With the sheet closed an end is `unseen` and raises one hidden-end event; opening the sheet clears `unseen`; closing it sends every end to `rest`. Publish waits while the website is saved and the website while the book is published; a PDF runs beside either. The PDF options (`single` / `2up` / `4up`, bleed, open) SHALL be kept per book in `localStorage` key `photobooks.finish.pdf.v1` (default single, bleed on, closed; broken or blocked storage reads as the default); writing them is not an undo step and does not make the book unsaved, and a write MUST keep every other book's entry, books of another library included.

#### Scenario: A hidden end outlives the pill

- **WHEN** a publish ends with the sheet closed and 60 s pass
- **THEN** the publish run is still `done` and `unseen`, and one hidden-end event was raised

#### Scenario: An end seen in the sheet is gone after closing

- **WHEN** a PDF ends with the sheet open and the sheet closes
- **THEN** the PDF run is `rest` and no hidden-end event was raised

#### Scenario: PDF options of another library's book survive

- **WHEN** book `x` of library A keeps `4up` and, with library B open, book `y` writes `single`
- **THEN** book `x` still reads `4up`
