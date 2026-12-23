# Career Studio

A job board for recent IT openings, with a private place to prepare and track each application.

**Open it:** https://lumbilak65-sketch.github.io/Kevin-Lumbila-s-PORTFOLIO/projects/career-hub/

It runs on GitHub's free tier. There is no AI service, no paid API, no server and no build step.

## How it fits together

| Part | Where it runs |
| --- | --- |
| Website | GitHub Pages, plain HTML, CSS and JavaScript in this folder |
| Job feed | GitHub Actions, hourly: `.github/workflows/career-feed.yml` runs `feed/discover.mjs` |
| Job list | `jobs.json` on the `career-data` branch, replaced on each run |
| Résumés, answers, applications | The visitor's own browser, encrypted with their passphrase |

The feed reads the public job APIs of Greenhouse, Lever, Ashby, Himalayas, Jobicy, Remotive and Remote OK. It keeps US roles first posted within seven days and drops anything without a date. If a source is down, its last known jobs stay until they age out.

## Change what it looks for

Edit `feed/sources.json`:

- `titles` and `excludeTitles` decide which job titles count.
- `greenhouse`, `lever` and `ashby` list employer boards. The name is the part of the address after `boards.greenhouse.io/`, `jobs.lever.co/` or `jobs.ashbyhq.com/`.
- `minHoursBetween` keeps requests within what each site asks for.

Saving the file on GitHub starts a new run. You can also start one from the Actions tab: "Career Studio job feed", then "Run workflow".

### Optional: federal jobs

Request a free key at https://developer.usajobs.gov, then add two repository secrets, `USAJOBS_KEY` and `USAJOBS_EMAIL`. The feed adds federal IT jobs near Washington, DC on its next run.

## Applying

1. Prepare an application from any job. The letter comes from your template, using only skills on your own list.
2. Approve it. This saves a fixed copy of the résumé, letter and answers.
3. Send it on the employer's site. The fill helper (`js/fill.js`), saved as a bookmark, types in your approved answers. It never submits, can't attach files, and skips demographic questions. Some custom dropdowns still need you.
4. Record the employer's confirmation.

## Good to know

- Data stays in one browser. Download a backup from Answers to move it or keep it safe. A forgotten passphrase can't be reset.
- GitHub may start hourly runs late, and pauses schedules on public repositories after 60 days without activity. If that happens, turn the workflow back on in the Actions tab.

## Run it locally

```
python3 -m http.server          # from this folder, then open localhost:8000
node --test feed/feed.test.mjs  # feed tests
node feed/discover.mjs jobs.json
```

Fonts: Schibsted Grotesk and Source Serif 4, both under the SIL Open Font License.
