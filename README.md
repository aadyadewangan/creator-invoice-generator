# Creator Invoice Generator

A React app that creators fill in to produce a **Tax Invoice** PDF for mCaffeine or Drip and Dip (both billed to Pep Technologies), or Hyphen (Kreative Beauty).

When a creator clicks **Generate Invoice**:

1. The PDF downloads to their device. It includes their address, PAN, optional GSTIN, bank details, an optional signature, the cancelled cheque, and the GST certificate if they uploaded an image of it.
2. If finance sync is configured, the PDF, cheque, GST certificate and signature are uploaded to Google Drive, in a folder per invoice under `<root>/<Brand>/<Invoice No> - <Name>`.
3. One row is added to the finance Google Sheet (tab `Invoices`). The row holds every detail in its own column: invoice no., brand, name, address, city, state, pincode, PAN, GSTIN, amounts and GST, bank details, plus links to each Drive file.

City and state are filled in automatically from the pincode, using the free India Post API (`api.postalpincode.in`). If the lookup fails, the creator types them in.

GST: if the creator says they are GST registered, they must enter a GSTIN (it is checked against their PAN) and upload the certificate. 18% GST is then added on top of the amount:
- If the creator's GSTIN state matches the brand's state (Maharashtra), it is split as CGST 9% + SGST 9%.
- Otherwise it is charged as IGST 18%.

## Running locally

```
npm install
npm start
```

## Finance sync setup (Google Cloud, one time)

Submissions go to a small Cloud Run function in [`backend/`](backend/). It saves the files to Drive and adds a row to the finance sheet, acting as a company Google account, so creators never sign in and nothing in Drive is shared outside the company.

Already created in Google Drive (their IDs are the defaults in `backend/index.js`):
- Folder **Creator Invoices**: uploads go into `Creator Invoices/<Brand>/<Invoice No> - <Name>/`
- Sheet **Creator Invoices - Finance**, tab `Invoices`

The account you sign in with in step 4 owns every uploaded file, and it needs edit access to that folder and sheet. Commands are for PowerShell, run from the `backend` folder.

**1. Install the Google Cloud CLI and sign in**
```powershell
winget install Google.CloudSDK
gcloud auth login
```

**2. Create a project and turn on the APIs.** Create a project at https://console.cloud.google.com (for example `mcaffeine-creator-invoices`) and link a billing account. Normal use stays inside the free tier. Then:
```powershell
gcloud config set project mcaffeine-creator-invoices
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com drive.googleapis.com sheets.googleapis.com
```

**3. Create the OAuth client.** In the console, go to **APIs & Services → OAuth consent screen**:
- Set **User type** to **Internal**. This means no Google review and no token expiry.
- Enter an app name and a support email.

Then go to **Credentials → Create credentials → OAuth client ID**, choose type **Desktop app**, and download the JSON file. Save it as `backend/oauth-client.json`. It is gitignored.

**4. Sign in once to get the refresh token**
```powershell
npm install
npm run token
```
The script opens Google sign-in in your browser. Approve access to Drive and Sheets. It then saves the three credentials to `backend/.secrets/` (gitignored).

**5. Store the credentials in Secret Manager, then delete the local copies**
```powershell
gcloud secrets create oauth-client-id --data-file=.secrets/client-id
gcloud secrets create oauth-client-secret --data-file=.secrets/client-secret
gcloud secrets create oauth-refresh-token --data-file=.secrets/refresh-token
Remove-Item -Recurse .secrets
$sa = "$(gcloud projects describe mcaffeine-creator-invoices --format='value(projectNumber)')-compute@developer.gserviceaccount.com"
foreach ($s in 'oauth-client-id','oauth-client-secret','oauth-refresh-token') { gcloud secrets add-iam-policy-binding $s --member="serviceAccount:$sa" --role=roles/secretmanager.secretAccessor }
```

**6. Deploy** (region Mumbai):
```powershell
gcloud run deploy creator-invoice-sync --source . --function submit --base-image nodejs22 --region asia-south1 --no-invoker-iam-check --set-secrets "OAUTH_CLIENT_ID=oauth-client-id:latest,OAUTH_CLIENT_SECRET=oauth-client-secret:latest,OAUTH_REFRESH_TOKEN=oauth-refresh-token:latest"
```
The command prints the service URL. `--no-invoker-iam-check` lets the website call the function without a Google login. Unlike granting access to `allUsers`, it works even when the organization only allows company accounts in IAM.

**7. Connect the site.** Put the service URL in `.env.production` as `REACT_APP_FINANCE_SYNC_URL` (already done for the live site, so Vercel picks it up on every build). An environment variable of the same name set in Vercel would take priority. Allow only the site's address to submit:
```powershell
gcloud run services update creator-invoice-sync --region asia-south1 --update-env-vars "ALLOWED_ORIGINS=https://invoice-generator-phi-flax.vercel.app"
```

To ship a code change later, run step 6 again. The URL stays the same.

**Troubleshooting**
- `Access blocked` or `admin_policy_enforced` at sign-in: the Workspace admin restricts which apps can use Google data. Ask them to mark this OAuth client as trusted under **Admin console → Security → API controls**.
- `invalid_grant` in the logs: the sign-in was revoked (at myaccount.google.com/permissions or by an admin), the account was suspended or deleted, or there were no submissions for 6 months. Run steps 4 and 5 again, using `gcloud secrets versions add <name> --data-file=...` in place of `create`, then redeploy.
- To see the logs: `gcloud run services logs read creator-invoice-sync --region asia-south1`. Logs show errors only, never the submitted details.

[`apps-script/Code.gs`](apps-script/Code.gs) is an alternative backend that needs no Cloud project. It only works if the Workspace admin allows web apps to be shared with "Anyone".

Notes:
- Anyone with the web app URL can add a row. The URL is visible in the site's code, so treat the sheet as an inbox, not a trusted source.
- The sheet holds bank account and PAN details. Share it only with finance.
