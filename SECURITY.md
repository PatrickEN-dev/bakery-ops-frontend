# Security

This project is a front end with fictional data. It has no login and no database, and what you type stays in your browser.

## What it protects

- Other sites cannot show the app inside a frame, and the browser refuses scripts, styles and requests from other sites.
- A spreadsheet is read in the browser, never uploaded, with limits for size and time. Only numbers of known items are stored, after a review.
- Text is always shown as text. Raw HTML in the code fails lint.
- A new version of a dependency waits seven days (with npm 11.10 or newer), and install scripts never run.

## What it does not protect

- A flood of requests from many computers. Only the hosting or its CDN can absorb it.
- There is no authentication. Anyone who uses the same browser can read and change the demonstration data.
- The content security policy accepts inline scripts, because the static pages need them. It would not stop an inline script injected into a page.
- The checks in the browser prevent mistakes, not attacks. A real server must repeat all of them.

## Reporting a vulnerability

Please do not open a public issue. In the **Security** tab of this repository, choose **Report a vulnerability**: only the maintainers can read it. Say what happens, how to reproduce it and on which commit.

Only the `main` branch receives fixes. This is a personal project, so there is no reward and no guaranteed answer time.
