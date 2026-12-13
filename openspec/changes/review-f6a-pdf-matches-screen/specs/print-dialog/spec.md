## ADDED Requirements

### Requirement: PDF photos print what the editor shows

The PDF painters SHALL print each placed photo as the editor paints it: a frame with a non-zero Adjust SHALL print through the editor's `adjustFilter` mapping (one formula for canvas, DOM and PDF), and a photo the browser decodes but pdf-lib cannot embed (WebP) SHALL print rather than be skipped; both are rasterized in the PDF worker as upright sRGB JPEGs. Unadjusted JPEG and PNG photos SHALL keep their original bytes. A photo that does not decode SHALL be reported once as `skipped: unsupported`.

#### Scenario: Saturation −100 prints grey

- **WHEN** a frame shows a red photo at Saturation −100 and the book is exported
- **THEN** the PDF's image for that frame is grey (sampled R = G = B within 2)
