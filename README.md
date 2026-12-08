# StockScope — mobile research dashboard

This repository contains the public, read-only web dashboard. The scanner code remains in the private `stocks-app` repository.

## Publish the dashboard

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open **Actions → Deploy StockScope dashboard** and rerun the latest run if it failed before Pages was enabled.

The site address will be:

`https://itayyosef100-arch.github.io/stockscope-dashboard/`

## Keep results in sync with the private scanner

The public dashboard is intentionally separate from the private scanner. To let the scheduled sync workflow read only the scanner's CSV:

1. Create a **fine-grained personal access token** for the account that owns both repositories.
2. Limit repository access to **only** `stocks-app`.
3. Grant **Contents: Read-only**. No write access is needed on the private scanner.
4. In this public repository, open **Settings → Secrets and variables → Actions → New repository secret**.
5. Name the secret `PRIVATE_REPO_READ_TOKEN` and paste the token value. Never commit the token or send it in a chat.
6. Run **Actions → Sync private scan results and deploy dashboard** once to test it. After that it checks hourly and publishes when the CSV changes.

Only `results.csv` is copied from the private scanner. The dashboard code does not contain the scanner's source code.

## Notes

- The dashboard is publicly accessible, as is the report stored in this repository.
- This is an educational research display, not investment advice or an instruction to buy or sell.
- The report can contain missing or stale third-party financial data. Check the original company filings before drawing conclusions.
