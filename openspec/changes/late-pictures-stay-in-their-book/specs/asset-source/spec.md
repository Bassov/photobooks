## MODIFIED Requirements

### Requirement: Photo-id caches belong to the open book

Everything the session keeps by photo id (session files, thumbs, tier pictures, shown pictures) SHALL belong to the open book only; a book holding an equal id MUST NOT read, show, print, publish or store it. Work that makes a picture or keeps a file for a photo (import, JPEG head pass, background warm, cache-miss file resolve, session-asset upgrade, sample thumbs) SHALL belong to the book open when it started: once another book is open it MUST store nothing, in memory or in DerivedCache.

#### Scenario: Equal ids in two books

- **GIVEN** book A is open with a retained file, thumb and tier picture for `asset-1-IMG_0001.jpg`
- **WHEN** book B, holding the same id for another file, opens
- **THEN** B finds none of them, and B's stored cache entry copies none of A's bytes; A opened again finds its own

#### Scenario: B's folder not readable

- **GIVEN** book B's photo folder is gone or waits for "Allow access", and book A was open before
- **WHEN** B is printed
- **THEN** B's photo under the shared id is missing in the PDF, never A's

#### Scenario: Work finished after the book was left

- **GIVEN** an import, head pass or thumb warm for `asset-1-IMG_0001.jpg` started in book A
- **WHEN** book B, holding the same id, opens before that work ends
- **THEN** B holds no file, thumb, tier picture, record change or stored cache entry from it
