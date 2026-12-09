# Put Valmoré online (free, permanent)

| Piece | Service | Why |
|---|---|---|
| Website + server | **Render** (free web service) | Gives you a public `https://….onrender.com` link |
| Database | **Neon** (free PostgreSQL) | Render's free disk is wiped on restart, so orders live here permanently |
| Order emails | **Google Apps Script** in your Gmail | Render's free plan blocks Gmail's email ports; this sends over HTTPS instead |

You'll need four values. Collect them as you go:

| Name | Where it comes from |
|---|---|
| `DATABASE_URL` | Step 1 (Neon) |
| `MAIL_WEBHOOK_URL` | Step 2 (Apps Script) |
| `MAIL_SECRET` | Already in your `.env` file |
| `ADMIN_PASSWORD` | Already in your `.env` file |

---

## Step 1: Create the database (Neon), about 3 min
1. Go to **https://neon.tech** → **Sign up** (choose *Continue with Google* or GitHub).
2. Create a project: name `valmore`, region **AWS Asia Pacific (Singapore)**, Postgres version default → **Create**.
3. On the project dashboard, click **Connect**, make sure **Connection pooling** is ON, and copy the connection string.
   It looks like `postgresql://neondb_owner:xxxx@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`
4. That is your **`DATABASE_URL`**. The tables are created automatically the first time the server starts.

## Step 2: Gmail relay for order emails, about 4 min
1. Go to **https://script.google.com** (signed in as **bistasuman820@gmail.com**) → **New project**.
2. Delete the sample code and paste everything from [`deploy/gmail-relay.gs`](deploy/gmail-relay.gs).
3. In the pasted code, replace `PASTE_YOUR_MAIL_SECRET_HERE` with the `MAIL_SECRET` value from your `.env` file.
4. Click **Deploy → New deployment** → gear icon → **Web app**:
   - *Execute as:* **Me**
   - *Who has access:* **Anyone**
   → **Deploy** → **Authorize access** → pick your Gmail → *Advanced* → *Go to project (unsafe)* → **Allow**.
   (Google shows "unsafe" because the script is your own and unverified. This is normal.)
5. Copy the **Web app URL** (ends with `/exec`). That is your **`MAIL_WEBHOOK_URL`**.
6. Optional check: open that URL in your browser. You should see `{"ok":true,"service":"Valmoré mail relay",…}`.

Gmail allows about **100 emails per day** this way, which is plenty for a shop.

## Step 3: Put the code on GitHub, about 3 min
1. Create a free account at **https://github.com** if you don't have one.
2. Click **+ → New repository**, name it `valmore`, choose **Private**, and **don't** add a README → **Create repository**.
3. Send Claude the repository URL (e.g. `https://github.com/yourname/valmore`). Claude will push the code.
   Your `.env` file, `data/` folder and `node_modules` are **never** uploaded (see `.gitignore`).

## Step 4: Deploy on Render, about 5 min
1. Go to **https://render.com** → **Get Started** → sign up with **GitHub**.
2. Click **New + → Blueprint** → connect your GitHub and select the `valmore` repository.
3. Render reads `render.yaml` and asks for the secret values. Paste:
   - `DATABASE_URL`: from Step 1
   - `ADMIN_PASSWORD`: from your `.env` (or choose a new strong one)
   - `MAIL_WEBHOOK_URL`: from Step 2
   - `MAIL_SECRET`: from your `.env`
4. Click **Apply**. The first build takes about 3 minutes. When it says **Live**, open the link shown at the top,
   e.g. **https://valmore.onrender.com**

## Step 5: Check it works
- Open your link: you should see the 3D intro → **Enter Now** → shop.
- Sign up, place a test order → you should receive an email at **bistasuman820@gmail.com**.
- Admin dashboard: **https://YOUR-LINK.onrender.com/admin.html**

---

## Where is the online database?
- **Admin dashboard:** `https://YOUR-LINK.onrender.com/admin.html`, with orders, eSewa codes and customers.
- **Raw tables:** **https://console.neon.tech** → your project → **Tables** (left menu) → `orders`, `order_items`, `users`.
  You can view, edit and export rows there. The **SQL Editor** lets you run queries, e.g.
  `SELECT order_no, customer_name, total_npr, status FROM orders ORDER BY id DESC;`

## Good to know
- **Free Render servers sleep** after 15 minutes without visitors. The next visit wakes it in about 30–60 seconds.
  Before a demo, open the site a minute early.
- **Updating the site:** change code → ask Claude to push → Render redeploys automatically.
- **Local vs online data:** orders made on `localhost` stay in your local `data/valmore.db`; the online site uses Neon.
- **Secrets:** never put `.env` values in GitHub. They only go in Render's *Environment* tab.
