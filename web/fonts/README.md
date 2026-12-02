# Fonts for reading settings

Used only when someone chooses **Letters → Dyslexia font** in *Settings → Accessibility* (or a
teacher chooses it for a pupil). The files are served from the school's own server; no font is
loaded from another site.

| File | Font | Licence |
|---|---|---|
| `OpenDyslexic-Regular.woff2`, `OpenDyslexic-Bold.woff2` | [OpenDyslexic](https://opendyslexic.org/) by Abbie Gonzalez | SIL Open Font License 1.1 (`OFL-OpenDyslexic.txt`) |
| `ComicRelief-Regular.ttf`, `ComicRelief-Bold.ttf` | Comic Relief (a free font in the style recommended by the British Dyslexia Association) | SIL Open Font License 1.1 (`OFL-ComicRelief.txt`) |

If the OpenDyslexic files are missing, Comic Relief is used instead. To add OpenDyslexic, run once
from the project folder (needs internet) and commit the files:

```sh
scripts/get-fonts.sh
```
