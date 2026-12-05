# Deploying the demo (free tiers)

Checked on 3 Dec 2026:
- **Render** free web service: sleeps after **15 minutes** with no traffic, and the next request takes **about 1 minute** to wake it. 750 free hours a month. Files on disk are wiped on every restart (we keep data in Neon, so that's fine). Render's own free Postgres expires after 30 days, so **we use Neon instead**.
- **Neon** free Postgres: permanent, **no credit card**, 100 compute-hours a month per project, sleeps when idle and wakes in under a second. Added in build step 2.

You create the accounts yourself. Claude never creates accounts or types passwords.

## A. Put the code on GitHub (once)

1. Sign in at https://github.com and create a new **private** repository called `guided-trust-layer`. Don't add a README (we have one).
2. In PowerShell, from the `guided-trust-layer` folder:

```powershell
git add .
```
```powershell
git commit -m "Step 1: scaffold and hello backend"
```
```powershell
git remote add origin https://github.com/<your-username>/guided-trust-layer.git
```
```powershell
git push -u origin main
```

## B. Create the Render web service (once)

1. Sign up at https://render.com with your GitHub account.
2. Click **New** → **Web Service**, then pick the `guided-trust-layer` repository.
3. Fill in:

| Setting | Value |
|---|---|
| Name | `gtl-backend` (this becomes part of the URL) |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install --include=dev && npm run build && cd ../dashboard && npm install --include=dev && npm run build` |
| Start Command | `npm start` |
| Instance type | **Free** |
| Health Check Path | `/health` (under Advanced) |

4. Click **Create Web Service** and wait for the log to say the service is live (3 to 5 minutes the first time).

## C. Check it

Open `https://<your-service-name>.onrender.com/health` on your laptop **and on your phone's browser**. Both should show:

```
{"ok":true,"version":"0.6.0","db":"up","dbKind":"pglite"}  (or "postgres" once Neon is connected)
```

Render redeploys automatically every time you `git push`.

## D. Add the Neon database (build step 2)

Until you do this, the deployed server uses an in-memory database that resets whenever Render restarts or sleeps. That works, but the evidence log and trusted-person alerts would vanish if Render sleeps mid-demo.

1. Sign up at https://neon.com (free plan, no card). Create a project called `guided-trust-layer`, region **AWS Asia Pacific (Singapore)** (closest to Mangaluru).
2. On the project dashboard click **Connect** and copy the connection string. It starts with `postgresql://` and ends with `?sslmode=require`. **This is a secret.** Don't paste it into chat, commit it or share it.
3. In Render: your service → **Environment** → **Add Environment Variable**: key `DATABASE_URL`, value = the connection string. Save. Render redeploys.
4. Open `/health`. It should now say `"dbKind":"postgres"`. The server creates the tables and loads the demo data by itself the first time.
5. To reset the demo data later from your laptop: create `backend/.env` containing `DATABASE_URL=<the string>` (the file is git-ignored), then run `npm run seed` in `backend`.

## E. Add the signing key and login secret (build step 3)

Without these, the server makes temporary keys at every start, so a Render restart or sleep logs everyone out mid-demo.

1. In `backend`, run:

```powershell
npm run keygen
```

2. It prints two lines, `SIGNING_KEY=...` and `JWT_SECRET=...`. **These are secrets.** Don't paste them into chat or commit them.
3. In Render → your service → **Environment**, add both as variables (key = the part before `=`, value = the part after). Save; Render redeploys.
4. Render's log should no longer show "using temporary keys".

## Before the demo

Open `/health` 2 minutes before going on stage so the server is awake.
