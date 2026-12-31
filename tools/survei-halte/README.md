# Survei Informasi Halte: backend

`Code.gs` is a copy of the Apps Script behind `/survei-informasi-halte`. It writes one row per respondent to the `responses` tab of the Google Sheet, and creates that tab on the first response.

The web app URL is `ENDPOINT` at the top of `survei-halte.js`. After changing the script, use **Deploy > Manage deployments > Edit > New version**, which keeps the same URL, and update the copy here.

## Data

- `id` is random. It lets later sections update the same row.
- `status` is `wajib_lengkap` once Q1–Q4 are saved, and `selesai` when the respondent finishes.
- An empty cell means the question was not answered. Checklist answers are codes joined with `;`.
- For another stop, add its name to the link: `/survei-informasi-halte?halte=Nama%20Halte`. Without it, the stop is recorded as The 101 Hotel Dago.

Field names and codes appear in both `survei-halte.js` and `Code.gs`, so change them together. The same goes for `COOLDOWN_SECONDS` and `SAVE_GAP_MS`.
