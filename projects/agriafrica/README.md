# AgriAfrica

AgriAfrica is a mobile-friendly agriculture web app prototype for farmers, vendors, and produce buyers across Africa.

## Why I built it

I wanted to make two decisions easier in one place. A farmer should be able to start with a phone photo and what they know about their field to explore which crops might fit. A buyer should be able to see who grew the produce, how it was grown, and what other buyers thought.

## What it does

- **Soil assessment.** Take or upload a photo of bare soil. The browser analyzes visible color and green areas. Climate and drainage inputs drive rule-based crop suggestions. A photo cannot measure pH or nutrients.
- **Produce marketplace.** Search by crop, grower, or location. Compare sample prices, growing conditions, and grower ratings.
- **Seller listings.** Create a produce listing with a price, location, growing conditions, and a contact email. Listings stay in the current browser. Marketplace reviews are sample data.

## Timeline

| Date | Milestone |
| --- | --- |
| November 23, 2026 | Built and privately deployed the first prototype with a camera and upload flow, crop suggestions, and a sample marketplace. |
| November 27, 2026 | Refreshed the responsive design and created a custom sunrise-and-field logo. |
| November 27, 2026 | Added the source code and interactive preview to my portfolio. |

## Run locally

From this folder, run `python -m http.server 8000` and open `http://localhost:8000`. Camera access requires browser permission and a secure context such as HTTPS or localhost. Photo upload also works when a camera is unavailable.

Built with HTML, CSS, JavaScript, browser camera APIs, Canvas, and local storage. The prototype uses basic image analysis and crop rules. Validated AI recommendations, shared listings, and verified reviews are future work.
