# Put Career Hub online

You need a free [Supabase](https://supabase.com) account for the database and a free [Vercel](https://vercel.com) account for the site. Neither depends on Claude or ChatGPT. It takes about 15 minutes, and a computer makes it easier than a phone.

## 1. Create the database

1. In Supabase, create a project in an East US region. Save the database password somewhere safe.
2. Choose **Connect** at the top of the project.
3. Copy the **Transaction pooler** address. This is `DATABASE_URL`.
4. Copy the **Session pooler** address. This is `DIRECT_URL`.
5. Put your database password into both, and add `?uselibpqcompat=true&sslmode=require` to the end of each. This encrypts the connection.

## 2. Create the site

1. In Vercel, choose **Add New**, then **Project**, and import the `Kevin-Lumbila-s-PORTFOLIO` repository.
2. Set **Root Directory** to `projects/career-hub/platform`.
3. Add these environment variables:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | From step 1 |
| `DIRECT_URL` | From step 1 |
| `BETTER_AUTH_SECRET` | 32 or more random characters. A password manager can make one. |
| `CRON_SECRET` | 24 or more random letters and numbers |

4. Choose **Deploy**. The tables are created during the first build.
5. Open the site and create your account.
6. Back in Vercel, add `ALLOW_SIGNUP` with the value `false`, then redeploy. Now only you can use it.

If you use your own domain, also set `BETTER_AUTH_URL` to its full address.

## 3. Turn on hourly searches

Vercel's free plan runs schedules once a day, so GitHub sends the hourly nudge.

1. In the GitHub repository, open **Settings**, **Secrets and variables**, then **Actions**.
2. Add a **variable** named `CAREER_HUB_URL` with the site's address.
3. Add a **secret** named `CAREER_HUB_CRON_SECRET` with the same value as `CRON_SECRET`.

Searches that are due start within the hour. The Automation page shows each run.

## 4. Optional extras

| To get | Add |
| --- | --- |
| Claude's writing and second opinions | `ANTHROPIC_API_KEY`. This is paid by use. `AI_DAILY_LIMIT` caps calls for each person each day. |
| Federal jobs near DC | `USAJOBS_KEY` and `USAJOBS_EMAIL` |
| Local jobs from many boards | `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` |
| Email alerts and password reset | `RESEND_API_KEY` and `EMAIL_FROM` |

Local jobs near Silver Spring mostly come from USAJOBS and Adzuna, so those two free keys are worth adding first.

## 5. Make yourself an admin

On a computer with the project installed and `DATABASE_URL` in `.env`:

```
npm run admin:grant -- you@example.com
```

## Running it somewhere else

Any host that runs Node 22 and can reach a Postgres database works: `npm ci`, `npm run db:migrate`, `npm run build`, `npm start`. Use `npm run scheduler` beside it instead of step 3.
