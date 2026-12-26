# Money Diary setup

You need a Google account and a computer. A phone is only needed for step 4.

Files: `app.gs`, `chart_switch.gs`, `Index.html`

**The code does not create the tabs.** Start from the Money Diary sheet or a copy of it.

**Already using your web app?** Go straight to step 6 to update it.

## 1. Get the sheet

**For yourself:** open *My Money Diary - Expense Manager* and go to step 2.

**For someone else** (so your own figures stay private):

1. **File → Make a copy.**
2. In the copy, open **Expenses**. Type `A2:F` in the name box (left of the formula bar), press Enter, then press Delete.
3. Open **Income**. Type `B2:C` in the name box, press Enter, then Delete. Keep the months in column A.
4. Share that copy with them as **Viewer**.
5. They open it and use **File → Make a copy**. Their copy is separate from yours.

## 2. Add the code

1. In the sheet: **Extensions → Apps Script**.
2. Set up these three files. Paste the whole of each attached file over what is there.

| Name in Apps Script | Type (under +) | Paste from |
|---|---|---|
| `app` | Script | `app.gs` |
| `chart_switch` | Script | `chart_switch.gs` |
| `Index` | HTML | `Index.html` |

3. Click **Save**.

Notes:

- Open the attached files in a text editor, not a browser.
- `Index` needs a capital I.
- Each file's code must be in the project only once. If there is a spare `Code.gs`, clear it or delete it.

## 3. Publish the web app

1. **Deploy → New deployment**.
2. Click the gear and choose **Web app**.
3. **Execute as:** Me. **Who has access:** Only myself.
4. **Deploy → Authorize access**, then pick your account.
5. Google may say it has not verified the app, because this is a personal script. Continue only if you trust where the code came from: **Advanced → Go to (project name) → Allow**.
6. Copy the web app link (it ends in `/exec`) and bookmark it.

Then reload the sheet and run **Money Diary → Fit to this screen**. The first time, it asks for permission. Run it once more after allowing.

## 4. Put it on your phone

1. Open the `/exec` link on the phone, signed in to the same Google account.
2. Android (Chrome): **⋮ → Add to Home screen**. iPhone (Safari): **Share → Add to Home Screen**.

## 5. First use

1. **File → Settings → Time zone:** pick yours, for example India Standard Time. It decides what "today" is.
2. Add this month's income on the **Income** tab or in the app. Daily limit = income ÷ days in the month.
3. Set **Month** and **Year** at the top of **Dashboard** and **Calendar**.
4. Add a test expense in the app, check that it shows in **Expenses**, then delete it.

Do not rename or delete any tab, including the hidden **Helper** tab.

## 6. Update later

- **`app.gs` or `Index.html`:** paste, **Save**, then **Deploy → Manage deployments → pencil → Version: New version → Deploy**. The link stays the same.
- **`chart_switch.gs`:** paste, **Save**, then reload the sheet.

## 7. If something goes wrong

| What you see | What to do |
|---|---|
| "This is the app's code file, not the app itself" or "google is not defined" | You opened the file. Use the `/exec` link. |
| "Identifier 'MD' has already been declared" | The `app.gs` code is in two files. Keep it in `app` only. |
| "No HTML file named Index was found" | Name the HTML file exactly `Index`. |
| "Sorry, unable to open the file at present" | Several Google accounts may be signed in. Open the link in a private window with the owner account. |
| Your change does not show in the app | Deploy a new version (step 6). |
