# Trip Questionnaires · Travel Fin Global

The home page asks guests to choose one of two questionnaires:

| Form | Key | Sections | Link straight to it |
| --- | --- | --- | --- |
| Visiting Sri Lanka (inbound tours) | `srilanka` | 10 | https://travelfin-srilanka-trip.netlify.app/?form=srilanka |
| Travelling abroad (outbound tours) | `outbound` | 9 | https://travelfin-srilanka-trip.netlify.app/?form=outbound |

Both forms live in `src.html` (`SL_SECTIONS` and `OB_SECTIONS`, configured in `FORMS`). Each saves its own draft
on the guest's device, and every response is stored with its form key in the `form` column.
Payment terms are required only on the Sri Lanka form; both forms require the name, an email or phone, and accepting the booking terms.


A branded, multi-step version of the *Sri Lanka Trip Planning Questionnaire*, with all 10 sections
from the original Word file. The landscape behind the form (sky, Sigiriya rock, a stupa and palms)
changes colour with each section. Each response is emailed to you through Web3Forms (`WEB3FORMS_KEY` in `src.html`). You can also log responses to a Google Sheet.

| File | What it is |
| --- | --- |
| `public/index.html` | The finished page that Netlify serves. |
| `netlify/functions/` | `submit` saves a response to the database; `responses` lists and updates them (needs `ADMIN_PASSWORD`). |
| `netlify/database/migrations/` | Postgres table for responses (Netlify Database, applied on deploy). |
| `src.html` | Source to edit. Run `python3 build.py` afterwards to rebuild `public/index.html`. |
| `apps-script.gs` | Google Apps Script that saves each response as a row in a Google Sheet (and can email you). |
| `logo.webp` | Travel Fin Global logo, embedded into the page by the build. |

## Where responses go
Every submission is saved to the Netlify Database **and** emailed through Web3Forms.
View them in the Trip Responses app (`../trip-admin`, https://travelfin-responses.netlify.app).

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
