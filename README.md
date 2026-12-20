# Shrooms · Pahadi Mushrooms

**[Open the live demo](https://shruti-bhatia-cell.github.io/Shrooms/)** · [Shop](https://shruti-bhatia-cell.github.io/Shrooms/#shop) · [Customer orders](https://shruti-bhatia-cell.github.io/Shrooms/#orders) · [Admin dashboard](https://shruti-bhatia-cell.github.io/Shrooms/#admin) · [About Us](https://shruti-bhatia-cell.github.io/Shrooms/#about)

**Little fungi. Big flavour.** A Himachal mushroom shop with 23 products, weight-based pricing, customer accounts, and a farm dashboard for managing products, team profiles and unpaid orders.

[![A basket of fresh mushrooms from the storefront](web/images/basket.jpg)](https://shruti-bhatia-cell.github.io/Shrooms/)

## Explore the GitHub Pages demo

No installation or login is required. Pick a mushroom and weight, choose **Buy now**, and select **Simulate order**. Open **Admin demo → Order plans** to change the sample order’s stage, then check **Customer orders**. You can also edit the catalogue and team profiles.

The public site is an interactive portfolio. It uses a fictional address and sample accounts. It accepts no real orders, payments or passwords. Edits, photos and simulated orders stay in the current tab until you refresh. Use sample data only.

## Test customer and admin sign-in locally

Install Python 3.11 or newer. Download and extract the [source ZIP](https://github.com/Shruti-Bhatia-cell/Shrooms/archive/refs/heads/main.zip) or clone the repository. In the project directory, run

```sh
python demo.py
```

These links and credentials are for the local Python demo only. They work while the demo server is running.

| Demo account | Sign-in link | Email | Demo password |
| --- | --- | --- | --- |
| Customer | [Customer login and orders](http://127.0.0.1:8767/#orders) | `shopper@example.test` | `ShopDemo-2026` |
| Admin | [Farm dashboard](http://127.0.0.1:8767/#admin) | `admin@example.test` | `FarmDemo-2026` |

[Home](http://127.0.0.1:8767/) · [Shop](http://127.0.0.1:8767/#shop) · [About Us](http://127.0.0.1:8767/#about)

Try placing an order with sample details, then log out and sign in as the admin to see it under **Order plans**. The demo creates a temporary SQLite database and uses a separate session cookie. Ctrl+C stops the server and clears the temporary database and uploads. The browser may retain cart items and favourites. These example credentials work only in the demo.

## Run a persistent local shop

On Windows, double-click **Start shop.bat**. Keep the terminal open while using the website. Open [the home page](http://127.0.0.1:8766/) if the browser does not open automatically. Press Ctrl+C in the server terminal to stop it.

On any supported platform, run `python server.py` from the project directory. The backend uses the Python standard library and SQLite. The frontend uses HTML, CSS and JavaScript. No package installation or build step is needed.

| Local account | Sign-in link | Credentials |
| --- | --- | --- |
| Customer | [Customer login and orders](http://127.0.0.1:8766/#orders) | Choose **Create account** and set your own email and password. |
| Admin | [Admin login](http://127.0.0.1:8766/#admin) | `admin@pahadi.local` and a unique first-run password in `private/admin-login.txt`. |

## Local customer accounts

Use the person icon and **Create account**. Browsing, saving favourites, and adding products to the cart work before signing in. Use **Buy now** to order a single pack, or **Add to cart** to combine products and adjust quantities. Choose **Proceed to billing** and sign in to finish the order.

**Place order** creates an unpaid order request. The payment page confirms that payment is a work in progress. No card information is collected. Customers can see their own order stages and planned dispatch dates under **My orders**.

## Local farm admin

Open [Admin login](http://127.0.0.1:8766/#admin) or select **Admin login** in the footer. Your local first-run credentials are in `private/admin-login.txt`. Keep this file private and use **Change password** on the dashboard. Changing the password removes the initial credentials file. Save your new password securely. Log out before testing a customer account.

- **Overview** shows open orders, their unpaid value, quantities to pack and products to restock.
- **Products** lets you add and edit products, photos, prices and availability. Fresh items have three weights. Pantry items use one pack size per product. Use JPG, PNG or WebP photos up to 5 MB. Leaving the photo blank for a new product displays a placeholder. A scheduled product becomes available on the specified date in India. Refresh an already-open shop to see changes.
- **Team** manages the profiles in **About Us → Meet our team**. Choose **Add member or team**, enter a name or list of names and a role, and choose **Growers** or **Product teams**. Growers appear first. You can preview a photo (JPG, PNG or WebP up to 5 MB), or leave a placeholder. Save the profile with **Show on About Us** checked to publish it. Use **Edit** to change or hide a profile later. Hidden profiles disappear from the list, but uploaded photos are still accessible by their direct links. The two introductory photos are separate from this list.
- **Order plans** lets you update the stage and planned dispatch date. Packing notes are visible only to the admin.
- **Feedback** contains messages submitted through the footer form. It does not send emails.

## Files and launch considerations

The site serves JPEGs from `web/images`. The initial products come from `catalog.py`. Once the database exists, manage products from the dashboard.

The `private` directory contains the SQLite database, initial admin credentials and uploaded photos. Keep it out of version control and public downloads. Stop the server before making a backup.

GitHub Pages publishes the static portfolio from the root of `main`. The root `index.html` loads the shared storefront with `web/preview.js` and sample data. After editing the seed catalogue or team, run `python build_preview.py` and commit the regenerated `web/preview-data.js`. The generator never reads the private database.

Use sample customer details during testing. For real commerce, use separate backend hosting and review the [GitHub Pages usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Before launch, replace the example email, confirm the location, story, names, prices, pack sizes and delivery terms, and arrange HTTPS, backups and privacy policies. No payment provider, email delivery or courier is connected.

Run `python -m unittest -v test_shop` for the API integration checks. They use a temporary database.
