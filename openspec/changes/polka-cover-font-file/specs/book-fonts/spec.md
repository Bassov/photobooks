## ADDED Requirements

### Requirement: A person's own title font file

A cover MAY store `style.titleFontFile` `{ name, file }` and the book's added fonts `fonts` (`{ name, file }[]`), `file` a bare `.ttf` / `.otf` name kept beside the book (`books/<id>/<file>`); a book without them SHALL save unchanged. The cover PDF SHALL set the title and spine in that file's face when its bytes load; when the file is not there (`gone`) or cannot be read or is no font (`unread`) it SHALL set them in the built-in face and report the reason, and the Finish check SHALL show one row for it, the two reasons in their own words.

#### Scenario: The title font did not load

- **WHEN** the cover PDF is painted and the title font file is missing
- **THEN** the PDF builds in the built-in face, the result says `gone`, and the Finish check row reads "…was not found"
