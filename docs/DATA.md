# Data: what is real, what is forecast, what comes from users

## Real (shown as facts, labelled "Official")

| Dataset | Rows | Source | Used for |
|---|---|---|---|
| AISHE institution directory | 70,018 | Ministry of Education, via BrahmjotSingh0/aishe-institutions-list and sparsh0106/LLM-Data-Analyst | College directory and pages, management, year established, website, affiliating university |
| NIRF Overall 2017–2025 | 901 | nirfindia.org, via Krishnakd24/NIRF-Rankings-Trends-Variations-and-Insights | Ranks, scores and the five parameter scores on college pages and /rankings |
| JoSAA final round 2019–2024 | 57.8k | josaa.nic.in OR-CR, via pardhavmaradani/josaa-sql-interface | Closing ranks, admission chances |
| JoSAA final round 2016–2018 | 14.4k | josaa.nic.in, via seshaljain/josaa-scrape (MIT) | Longer history for the spread model |

### Cleaning notes

- **Quotas.** Only AI, OS and HS are kept, which cover the large majority of seats. The small special quotas (GO, JK, LA) are dropped.
- **Preparatory ranks.** Ranks with a "P" suffix come from the preparatory list and are on a different scale, so they are excluded.
- **Gender pools.** These are normalised to Neutral and Female. Before 2018, all seats are Neutral.
- **Matching JoSAA names to AISHE codes.** Names are matched by token-sort similarity of 93 or more, preferring universities and standalone institutions. Thirty-odd hard cases are fixed by hand in `FORCED` (`ml/pipeline/build_data.py`); examples are IIT Bombay and Madras, NIT Surathkal, BIT Mesra and the IIIT renames. Seven JoSAA institutes have no AISHE match; they get a `JOSAA-` code and the page says so.
- **Display names.** These come from NIRF where available, otherwise from JoSAA, otherwise from AISHE, which lists IIT Bombay as "IIT, Mumbai". The AISHE name is kept as `aisheName`.

## Forecast (labelled "Forecast")

The 2025 closing-rank band (10th to 90th percentile) for 11,146 programme × quota × category × pool series. See `ml/reports/cutoff_model.json`.

## Reported by the college (labelled "Reported by college")

Seats, annual fees and scholarship rules, entered by a verified college on the desk.

## Students' own records

Each record is labelled by status: Predicted, Self-reported, Uploaded, or Checked (by a Seatwise admin).

## Created by people using Seatwise

Student profiles, records, offers, consents, messages, ratings, payments and browsing events are created only by real users. Nothing is pre-filled.

## Not used

The dataset pack's synthetic files (simulated students, browsing events, offers) are not loaded or used anywhere.

`colleges_fees_placements_DEMO_unverified.csv`. Its publisher does not document where the fees and placement figures came from, so Seatwise does not show them.

## Licences

The AISHE, NIRF and JoSAA data are Government of India publications. The scraper repositories are credited above; josaa-scrape is MIT. Credit these in any report.
