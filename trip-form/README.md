# Sri Lanka Trip Questionnaire · Travel Fin Global

A branded, multi-step version of the *Sri Lanka Trip Planning Questionnaire*, with all 10 sections
from the original Word file. The landscape behind the form (sky, Sigiriya rock, a stupa and palms)
changes colour with each section. Each response is emailed to you through Web3Forms (`WEB3FORMS_KEY` in `src.html`). You can also log responses to a Google Sheet.

| File | What it is |
| --- | --- |
| `index.html` | The finished page. Host it anywhere (Netlify, GitHub Pages, your website). |
| `src.html` | Source to edit. Run `python3 build.py` afterwards to rebuild `index.html`. |
| `apps-script.gs` | Google Apps Script that saves each response as a row in a Google Sheet (and can email you). |
| `logo.webp` | Travel Fin Global logo, embedded into the page by the build. |

## Optional: also collect responses in Google Sheets
1. Follow the steps at the top of `apps-script.gs` to deploy it as a web app.
2. Paste the web-app URL into `const SUBMIT_URL = "";` in `src.html`.
3. Run `python3 build.py` and publish `index.html`.

Email delivery through Web3Forms works without this step.
Guests can still copy their answers on the thank-you screen.

## Why not a plain Google Form?
Google Forms only lets you change the header image, the theme colour and the font. It can't use
custom backgrounds, scene changes, chip pickers or the date calculator. This page keeps the Google
part (the response Sheet) and drops those limits.
