# GDAS Bali Health Assessment – Setup Guide

Two files:

- **health-assessment.html** – the guest form (one self-contained page, no Elementor, logo built in).
- **Code.gs** – the Google Apps Script that turns each submission into a PDF, saves it to Google Drive and emails it.

Setup takes about 20 minutes. Use the company Google Workspace account that should own the files.

## 1. Create the Drive folder

1. In Google Drive, create a folder, e.g. **Retreat Health Assessments**.
2. Share it only with the care team (ELC doctor, retreat coordinator, Health & Wellness Manager).
3. Open the folder and copy its ID from the address bar: the part after `/folders/`.

Optional: create a Google Sheet for a submissions log and copy its ID (the part between `/d/` and `/edit`).

## 2. Set up the Apps Script

1. Go to [script.google.com](https://script.google.com) → **New project**. Name it "GDAS Health Assessment".
2. Delete the sample code and paste in everything from **Code.gs**.
3. At the top, fill in `CONFIG`:
   - `FOLDER_ID` – the folder ID from step 1
   - `NOTIFY_TO` – who receives each assessment (e.g. the retreat coordinator and the ELC doctor, comma separated)
   - `SHEET_ID` – optional log sheet ID (leave `''` to skip)
4. Save. In the function menu choose **testSetup** and press **Run**. Approve the permissions (Drive and Gmail). You should receive a test email.
5. **Deploy → New deployment → type: Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Press Deploy and copy the **Web app URL** (ends with `/exec`).

## 3. Connect the form

Open **health-assessment.html** in a text editor, find this line near the bottom and paste the URL between the quotes:

```
const ENDPOINT = "__ENDPOINT__";
```

becomes

```
const ENDPOINT = "https://script.google.com/macros/s/XXXX/exec";
```

Until this is done the page runs in demo mode and sends nothing.

## 4. Put it on gdasbali.com (no Elementor)

**Recommended – upload as its own page:**

1. In your hosting control panel (cPanel File Manager) or by FTP, open `public_html`.
2. Create a folder **health-assessment** and upload the file into it, renamed to **index.html**.
3. The form is now live at **https://gdasbali.com/health-assessment/**. It does not use the WordPress theme or Elementor, so nothing on the main site changes.
4. Make sure no WordPress page uses the slug `health-assessment`.

**Links per retreat** (preselect the retreat for the guest):

- https://gdasbali.com/health-assessment/?retreat=mind-balance
- https://gdasbali.com/health-assessment/?retreat=body-balance
- https://gdasbali.com/health-assessment/?retreat=sleep-well
- https://gdasbali.com/health-assessment/?retreat=detox
- https://gdasbali.com/health-assessment/?retreat=custom

Put the right link in each booking confirmation email.

## 5. Test it

Submit one test assessment from your phone. Check that:

- the PDF appears in the Drive folder (inside a subfolder named after the retreat),
- the team email arrives with the PDF and the list of "Yes" answers,
- the guest copy arrives at the test email address.

## Good to know

- **Changing the questions:** ask for an updated HTML file; the Apps Script does not need to change.
- **Updating the script:** after editing Code.gs, use **Deploy → Manage deployments → Edit → New version**, so the same URL keeps working.
- **Email limits:** Google Workspace accounts can send about 1,500 emails a day, far more than needed.
- **Privacy:** answers go straight from the guest's browser to your Google account. They are not stored on the website. Keep the Drive folder shared only with the care team, in line with Indonesia's Personal Data Protection Law (Law No. 27 of 2022).
- **Spam:** the form has a hidden spam trap. Submissions without a valid email are rejected.
- **Saved progress:** guests' answers are saved on their own device until they submit, so they can stop and continue later.
