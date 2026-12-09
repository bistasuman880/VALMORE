# Valmoré — Royal Watch Store

A luxury watch e-commerce site with a 3D intro, customer accounts, eSewa payments,
an orders database, Gmail notifications for new orders and an owner dashboard.

---

## 1. Start the website

Open PowerShell in this folder and run:

```powershell
npm start
```

Then open **http://localhost:3000** in your browser.

| Page | Address |
|---|---|
| 3D intro (Enter Now) | http://localhost:3000 |
| Shop | http://localhost:3000/shop.html |
| Admin dashboard (orders database) | http://localhost:3000/admin.html |

> Opening the HTML files by double-clicking does **not** work any more: login, orders and the 3D page need the server.
> If `npm` is not found, close and reopen PowerShell (Node.js was just installed).

---

## 2. Turn on Gmail notifications for new orders

Every new order is saved to the database right away. To also get an **email to bistasuman820@gmail.com**,
Gmail needs an **App Password** (a special 16-character password just for this app):

1. Sign in to the Gmail account at https://myaccount.google.com/security
2. Turn on **2-Step Verification** (required by Google).
3. Go to https://myaccount.google.com/apppasswords
4. Type a name such as `Valmore`, click **Create**, and copy the 16-character password.
5. Open the **`.env`** file in this folder and paste it:
   ```
   GMAIL_USER=bistasuman820@gmail.com
   GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
   ```
6. Stop the server (`Ctrl + C`) and run `npm start` again.
   The console should say: `Order emails: ON → bistasuman820@gmail.com`

When ON, each order sends:
- **To you:** the order number, items, total in NPR, the customer's eSewa ID + **transaction code**, phone and address.
- **To the customer:** a "we received your order" confirmation.

---

## 3. Go to the database

All data lives in one file: **`data/valmore.db`** (SQLite).

### Option A: Admin dashboard (easiest)
1. With the server running, open **http://localhost:3000/admin.html**
2. Enter the admin password. It's the `ADMIN_PASSWORD` line in **`.env`**, and you can change it there.
3. You'll see:
   - **Orders**: customer, items, total, the eSewa ID they paid from and their **transaction code**.
   - **Status dropdown**: after you check your eSewa app and see the money arrived, set it to
     *Payment Confirmed*. Later, set *Shipped* and then *Delivered*. Customers see this status under **My Account → My Orders**.
   - **Customers**: everyone who signed up.

### Option B: Open the raw database file
1. Install **DB Browser for SQLite** (free): https://sqlitebrowser.org/dl/
2. Open `data/valmore.db` → **Browse Data** tab → choose a table.

| Table | What's inside |
|---|---|
| `users` | Customer accounts (passwords are stored hashed, never in plain text) |
| `sessions` | Logged-in sessions |
| `orders` | One row per order: customer, address, total (NPR), eSewa payer ID, transaction code, status |
| `order_items` | The watches in each order |

---

## 4. How the eSewa payment works

1. The customer adds watches → **Proceed to Checkout** → logs in or signs up.
2. Checkout shows your eSewa ID **9815304368** with a Copy button and the exact amount in NPR.
3. The customer sends the money in their eSewa app, then enters their eSewa ID and the **transaction code**.
4. **Confirm Order** saves the order as *Pending Verification* and emails you.
5. You check your eSewa account for that transaction code, then mark the order *Payment Confirmed* in the dashboard.

To change the eSewa ID or the notification email, edit `ESEWA_ID` or `OWNER_EMAIL` in `.env` and restart.

---

## 5. Project structure

```
server.js            Backend: database, login/signup, orders, emails, admin API
.env                 Your private settings (eSewa ID, Gmail, admin password). Never share it.
data/valmore.db      The database (created automatically)
public/
  index.html         3D intro page (three.js)
  shop.html          The store
  admin.html         Owner dashboard
  js/products.js     Watch catalogue + NPR prices (edit names/prices here)
  js/app.js          Shop logic: cart, login, checkout
  js/intro.js        3D watch scene
  css/               Styles
```
