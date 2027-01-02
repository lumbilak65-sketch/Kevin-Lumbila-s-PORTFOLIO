# The apply helper

It opens each approved application's form in a browser on your own computer, fills in your answers, attaches the tailored résumé and submits it. You can watch it work.

It hands the form to you when:

- the site asks it to prove you're a person
- a required question has no saved answer
- there's a box to agree to terms
- the employer needs an account
- no confirmation appears after submitting

It leaves demographic questions blank. If one is required, it asks you.

## Set up

You need [Node.js 22 or newer](https://nodejs.org).

```
git clone https://github.com/lumbilak65-sketch/Kevin-Lumbila-s-PORTFOLIO
cd Kevin-Lumbila-s-PORTFOLIO/projects/career-hub/platform
npm install
npx playwright install chromium
```

**With the hosted edition:** create a key in Career Hub under Settings. Make a file named `.env` in this folder:

```
CAREER_HUB_URL=https://your-site.vercel.app
CAREER_HUB_KEY=chub_...
```

Then run `npm run apply`.

**With the browser edition:** open an approved application, choose "Download for the apply helper", then run:

```
npm run apply -- --pack "path/to/file.json"
```

## Try it safely first

`npm run apply -- --review` fills in each form and leaves the last click to you. Use it until you trust what it writes.

## Worth knowing

- You're responsible for what's sent in your name, so keep your saved answers true and current.
- Some sites' terms don't allow automated applications. For those, use `--review` or apply by hand.
- A few strong applications beat many weak ones. The daily limit starts at 5 for that reason.
- It was tested on forms built to match common layouts. Employers change theirs, so check the first few.
