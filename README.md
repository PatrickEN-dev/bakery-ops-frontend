# Bakery operations, front end

A wholesale bakery receives orders all day, bakes at night and delivers before sunrise. This front end answers the four questions that decide whether that works:

- What do we bake tonight, and in how many batches?
- Does the flour last until next week?
- What does each roll cost?
- Where did yesterday's bread go?

It is a complete, interactive template with fictional data. There is no login and no server: everything runs in the browser, behind an interface that a C# API can implement later.

![Next bake: a sheet with customers as rows and products as columns. The sum of each product, its batches and an alert about flour are on top](docs/images/next-bake.png)

## Try it in one minute

1. **Next bake.** Add 500 French rolls to _Arco do Vale_ and press Enter. The total, the batches and the ingredients follow, and the flour alert appears.
2. **Inventory.** Place the purchase, then receive it. The alert is gone and the movement is on record.
3. **Recipes.** Double the price of flour. Every margin that depends on it changes.
4. **Day close.** Confirm picking, then report 100 French rolls fewer than ordered. Dispatch stops until you choose who gets less.
5. **Losses.** The bake you just closed shows up apart from the 28 days of history.

_Restore initial data_, in the menu, starts over. The interface is in English and Brazilian Portuguese.

## Screens

| Screen     | What it decides                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| Next bake  | Orders by customer and product, units and batches to bake, ingredients that will be short                                   |
| Week       | The next 7 delivery days: orders for the next bake, the average of the last 4 same weekdays for the others, or a typed plan |
| Inventory  | How many days each ingredient lasts, what to buy from whom, purchases on the way, every movement                            |
| Recipes    | Cost per batch and per unit, and the margin over raw material, with editable prices                                         |
| Day close  | Picking, production and dispatch, in this order, each confirmed once                                                        |
| Losses     | What was baked and not dispatched, and what was dispatched and not sold, by day, product and customer                       |

<table>
  <tr>
    <td width="74%"><img src="docs/images/week.png" alt="Week: one row per delivery day, one column per product, and where the selected number comes from"></td>
    <td rowspan="2"><img src="docs/images/next-bake-phone.png" alt="Next bake on a phone: one row per product, open to change the order of each customer"></td>
  </tr>
  <tr>
    <td><img src="docs/images/losses.png" alt="Losses: production and sales losses of the last 28 days, with the worst day named on the chart"></td>
  </tr>
</table>

## Interface

- **Products are always the columns.** Next bake, Week and Dispatch are the same sheet, so the numbers of a column can be compared and added, and the sum sits on top because it is the answer.
- **One mark is one thing you can count**: a batch, or an average day of stock. The line across the stock marks is how many days are needed.
- **Colour has three meanings**: green is action and quantity, yellow is a number changed by a person, red is something missing. Each one also has a text or a shape.
- **On phones** the sheets become one row per product or day, and the shortage alert stays in view while someone types.
- Every field and button works with the keyboard, and the layout holds from 320 to 1920 px.

## Business rules worth knowing

- A **run** is one production day and every delivery it covers. Nothing is baked on Sundays, on January 1st or on December 25th, so a Saturday run covers Sunday and Monday.
- Ingredient use is `units × recipe grams ÷ recipe yield`. Batches stay fractional; only purchases round up, to whole packs.
- A purchase is needed when what is in stock plus what is on the way does not cover the next 7 delivery days and one more average day.
- Averages skip national holidays with a fixed date and always show the four sales behind them.
- Confirming picking locks the orders. Confirming production freezes the cost per unit, so a later price change never rewrites a past loss.
- Production loss is not typed by anyone: it is what was produced minus what was dispatched.

## Architecture

```mermaid
flowchart LR
  app["app<br/>routes and metadata"] --> features["features<br/>one folder per screen"]
  features --> components["components<br/>shared interface"]
  features --> queries["api<br/>contract and queries"]
  features --> domain["domain<br/>business rules"]
  queries --> client["api/client.ts"]
  client --> demo["api/demo<br/>runs in the browser"]
  client -.-> http["C# API<br/>later"]
  demo --> domain
```

- **`src/domain`** holds the rules as pure functions. No React, no storage, no clock, no language. Each formula exists once and has a test.
- **`src/api`** holds the contract, [`BakeryApi`](src/api/bakery-api.ts). It returns facts such as orders, balances and history. Totals, needs and margins are derived in `domain`.
- **`src/api/demo`** implements the contract in the browser. Commands are pure functions from one state to the next, and the initial data is produced by running those same commands for the day before, so balances and movements cannot disagree.
- **`src/features`** has one folder per screen. Screens never import each other.
- **`src/i18n`** has one typed object per language. A missing or extra text does not compile.

ESLint enforces these directions, so a wrong import fails lint, and the CI, instead of waiting for a review.

### Connecting the C# API

1. Implement `BakeryApi` over HTTP, turning error responses into [`ApiError`](src/api/api-error.ts) codes.
2. Return it from [`src/api/client.ts`](src/api/client.ts), the only place that names the demo implementation for the screens. If the API has another address, add it to `connect-src` in [`next.config.ts`](next.config.ts), or the browser will refuse the requests.
3. Remove what only a demonstration needs: _Restore initial data_ in [`shell/restore-demo.tsx`](src/components/shell/restore-demo.tsx) and in the error page, and the query options for offline data in [`app-providers.tsx`](src/components/app-providers.tsx), where retries should be turned on.

The screens and the queries stay as they are. One cost to accept knowingly: the server will need its own version of the recipe consumption to validate picking, so that rule will exist in both places.

## Security

In place:

- **Headers**, in the production build. The browser only loads files from this site, and no other site can show the app inside a frame. A `<style>` or a `style` attribute in the server HTML breaks this policy: change the component, not the policy.
- **Addresses.** Every unknown address answers with the same stored 404 page, so invented addresses cannot fill the server.
- **Commands.** The API refuses items and dates that do not exist, and lists with a missing or repeated row. A refused command changes nothing.
- **Dependencies.** Install scripts never run, and a new version waits seven days (with npm 11.10 or newer). For an urgent fix, use `npm install <package>@<version> --min-release-age=0`. The CI pins every action by commit and checks signatures and known vulnerabilities.

Deliberately not in place: a login, because the data is fictional; and a policy that refuses inline scripts, because static pages need them. Never keep a token in the browser storage: any script of the page can read it.

The checks in the browser prevent mistakes, not attacks, so the C# API must:

1. Use parameterised queries only, and take column names from a fixed list.
2. Authorise every command on the server, never in `src/proxy.ts`.
3. Limit how many requests each user can send, and how large they can be.
4. Repeat every check of items, ranges and dates, and answer with error codes, without internal details.

[`SECURITY.md`](SECURITY.md) explains how to report a vulnerability.

## Decisions

| Decision                                                    | Instead of                    | Why                                                                                                             |
| ----------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Next.js 16 with Cache Components, every page static         | A plain single-page app       | Titles and navigation arrive as HTML; only the data waits for the browser                                       |
| TanStack Query over a typed interface                       | A global store                | The screens already behave as if the data were remote, including pending and failed changes                     |
| Invalidate everything after a change                        | Invalidating query by query   | Five small reads. A forgotten key would show a wrong total, which is worse than a repeated read                 |
| Base UI for the button, input, dialog and notifications     | A styled component library    | Keyboard and focus behaviour come tested; the look stays ours                                                   |
| Plain tables                                                | A table library               | Nothing here sorts, filters or virtualises                                                                      |
| One small HTML and CSS chart                                | A chart library               | One stacked bar chart does not pay for a dependency                                                             |
| Lucide for eleven icons                                     | Drawing them by hand          | Only the icons in use reach the browser                                                                         |
| Two typed objects for the languages                         | An i18n library               | Two languages, no translators, and the compiler checks the texts                                                |
| TypeScript 6                                                | TypeScript 7                  | The ESLint tooling for Next.js does not accept version 7 yet                                                    |

## Running it

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

| Command            | What it does                                                                   |
| ------------------ | ------------------------------------------------------------------------------ |
| `npm test`         | Rules and demo API, including every day of a year                              |
| `npm run build`    | Production build                                                               |
| `npm run test:e2e` | A whole bakery day with the keyboard, and accessibility and security checks on every screen, at 1440 and 360 px |
| `npm run check`    | Lint, types, tests and build                                                   |

The browser tests use the production build: run `npm run build` and, the first time, `npx playwright install chromium webkit` before them.

## Known limits

- The data lives in one browser. Clearing the site data, or opening it on another production day, starts the demonstration again.
- Numbers typed in Day close are kept only when the step is confirmed.
- Movable holidays, such as Carnival and Good Friday, are treated as ordinary days.
- There is no lot or expiry date control, no route planning and no nutrition label.
- Prices are illustrative, and the margin covers raw material only.
- The bakery, its customers and its suppliers are fictional.

## License

[MIT](LICENSE)
