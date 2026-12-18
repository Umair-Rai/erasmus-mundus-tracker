# Erasmus Mundus Tracker

FastAPI backend + React/TypeScript frontend. There is no database: the backend reads the
Excel files in this folder directly and re-reads a file whenever it changes on disk.

| File | Tab |
| --- | --- |
| `Direct_CS.xlsx` (sheet `All Direct CS-AI`) | Direct CS / AI |
| `InDirect_CS.xlsx` (sheets `All Remaining Adjacent`, `Open Oct28-Dec31`) | CS-Adjacent |
| `All_Scholarships.xlsx` (sheet `All EMJM`) | Catalogue |

Each `Read Me` sheet is shown as "Notes & legend". A note whose first word matches a
programme's acronym (e.g. `MIPDaL discrepancy`) is shown as a warning on that programme.

## Run (development)

```powershell
# terminal 1 - API on :8000
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\uvicorn app.main:app --reload

# terminal 2 - UI on :5173 (proxies /api to :8000)
cd frontend
npm install
npm run dev:api
```

`npm run dev` needs no backend: it reads the static JSON in `frontend/public/data/`, like the live site.

## Run (single server)

```powershell
cd frontend; npm run build
cd ..\backend; .venv\Scripts\uvicorn app.main:app
```

Open http://127.0.0.1:8000. Set `DATA_DIR` to read the spreadsheets from another folder.

The spreadsheets are git-ignored. When one is missing the backend serves the published snapshot in
`frontend/public/data/` instead. When both exist, rows in the snapshot with a newer `research_checked`
(tracker) or `checked_on` (catalogue) date win over the spreadsheet row, so research recorded in the
snapshot isn't lost when an older sheet is re-imported.
Sheet names and column headers are mapped in `backend/app/loader.py`; unmapped headers are
logged as warnings.

## Fee data

`backend/data/fees.json` holds researched tuition fees for the tracked programmes (Direct CS / AI and
CS-Adjacent), keyed `direct:ACRONYM` / `adjacent:ACRONYM`. Each entry has the headline `fee`, a short
`fee_note`, a longer `fee_detail`, the `fee_source` page, the `fee_checked` date and a `fee_status`:

| `fee_status` | Meaning |
| --- | --- |
| `published` | Read on the programme's (or a partner university's) own page |
| `unverified` | Only from a search summary or third-party listing; confirm on the programme site |
| `not_found` | No fee published, or the site couldn't be read |

`fee_year_eur` is the approximate yearly tuition for a non-EU self-funded student (`0` = no tuition,
`null` = unpublished or unclear); the Tuition fee filter bands are built from it.

The backend merges this file into the tracker rows, and edits show up without a restart. Fees change
every intake, so re-check a programme's official page before relying on a figure.

## Saved programmes

There are no accounts or sign-in. Visitors can bookmark programmes, set a status (Planning / Applying / Applied /
Accepted / Rejected) and keep notes. These are stored in the browser's local storage (`mundus.shortlist.v1`), so
they stay on that browser and device and are lost if the site data is cleared.

## Logo

`frontend/branding/logo-source.png` is the original artwork. The navbar logo, favicon and apple-touch icon in
`frontend/public/` (`logo.png`, `favicon.png`, `apple-touch-icon.png`) are the same art trimmed and resized from it.

## Add to calendar

Programme details have an Add to calendar button (a `.ics` file with reminders 7 days and 1 day before the
deadline, plus a Google Calendar link). The Deadlines and Saved pages can export all their deadlines at once.
Events are all-day on the deadline date because the exact closing time and time zone are only free text.

## Live site (GitHub Pages)

https://umair-rai.github.io/erasmus-mundus-tracker/

GitHub Pages can't run the API, so the live site reads static JSON from `frontend/public/data/`.
Pushing to `main` rebuilds and redeploys it (`.github/workflows/pages.yml`).

The spreadsheets (`*.xlsx`) are not in the repository: only the data the site displays is published.
To refresh the live data after editing a spreadsheet:

```powershell
cd backend; .venv\Scripts\python export_static.py
cd ..; git add frontend/public/data; git commit -m "Update data"; git push
```

To preview the static build locally: `cd frontend; npm run build:static`, then serve `frontend/dist`.
