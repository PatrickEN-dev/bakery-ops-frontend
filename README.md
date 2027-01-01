# Bakery operations, front end

A wholesale bakery receives orders all day, bakes at night and delivers before sunrise. This front end answers the four questions that decide whether that works:

- What do we bake tonight, and in how many batches?
- Does the flour last until next week?
- What does each roll cost?
- Where did yesterday's bread go?

**[Open the live demo](https://bakery-ops-frontend.vercel.app)**

It is a complete, interactive template with fictional data. There is no login and no server: everything runs in the browser, behind an interface that a C# API can implement later.

![Home: the units to bake in the night, its three steps, what needs attention, and the sales, margin and losses of the last 7 days](docs/images/home.png)

## Try it in one minute

1. **Home.** The night, its next step, what is out of the ordinary and the last 7 days, on one screen.
2. **Orders.** Open _Supermercado Arco do Vale_, type 9,000 for _French roll_ and save. Back on Home, the order is pointed out as unusual, and flour no longer lasts the week.
3. **Special orders.** In the second tab of Orders, 1,000 coxinhas for a party wait for chicken. Write down another order for next week and see from which day its ingredients are bought.
4. **Inventory.** It says what to buy, for whom and until which day. Copy an order, press _I bought it_ on each purchase, and the warning leaves Home. Receive one at another price, and the cost of what uses it follows. Then type 40 as the count of flour, as if counting sacks: it asks before it believes you.
5. **Production.** Type 30 kg of flour more than asked and confirm the picking. In _Oven_, open the first rack and type 23, then 97, then 41 °C: bread that hot is not packed, and the rack stops. Back in the night, count 100 French rolls fewer than ordered. The night only closes after you choose who gets less, and then it says how far the flour went beyond the recipes and what that cost. Each route has a _Delivery note_ to print.
6. **Results.** Under _Losses_, follow the ingredients from what was produced to what was sold, then pick a day and see which products were lost. Two customers have not said yet what they did not sell on the last delivery: write it down in _Leftovers_, the third tab of Orders, and the numbers of Results follow.
7. **Recipes and prices.** Create a product with an ingredient that the bakery does not have yet, see what is left per unit before you save it, and put it in a special order. Inventory then says how much of the new ingredient to buy.
8. **Import and export.** Download everything, change one number in Excel and bring the file back. Only that number changes, and it can be undone.

_Restore initial data_, in the menu, starts over. The interface is in English and Brazilian Portuguese. It opens in the language of the browser, and a cookie keeps the choice of the other one for a year.

## Screens

| Screen                  | The question it answers  | What can be done there                                                                               |
| ----------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------- |
| Home                    | What is going on?        | Start or continue the step of the night, open what needs attention, open a figure of the last 7 days |
| Orders                  | Who ordered what?        | Change the orders by customer or product, next to what each usually orders and sells; add a customer |
| Orders, special orders  | Is anything missing?     | Write down an order for a date, see at once what it still needs, change it or cancel it              |
| Orders, leftovers       | What was not sold?       | Write down, for each of the last 7 delivery days, what every customer received and did not sell      |
| Production              | What is the next step?   | Pick the ingredients, count what was made, write when each route left, print the sheet of the night  |
| Production, oven        | When does it all bake?   | See each rack and the capacity, write temperatures and stops, print labels, change ovens and routes  |
| Production, past nights | What happened that day?  | Open any of the last 14 nights: what was made, lost and missing. Find who received a lot             |
| Production, next nights | Which night is busiest?  | Plan the next nights over the last 4 sales of the same weekday, shown under each bread               |
| Inventory               | What do we have to buy?  | See until when to buy, copy the order, check what arrived, correct a count, a price or a supplier    |
| Results                 | Are we doing better?     | Sales, margin, losses and production targets over 7 or 28 days, by day, customer and product         |
| Recipes and prices      | What earns us the least? | Create a product, change its recipe or its price and see the margin while you type                   |
| Import and export       | What changed in Excel?   | Import orders, plan, stock and prices; download all the data                                         |

The last two sit below a line in the menu, or under _More_ on a phone, because nobody opens them every day.

<table>
  <tr>
    <td width="74%"><img src="docs/images/results.png" alt="Results: sales, margin and losses of the last 28 days against the 28 before, with the sales by day, by customer and by product"></td>
    <td rowspan="3"><img src="docs/images/home-phone.png" alt="Home on a phone: the units to bake, the steps of the night and what needs attention"></td>
  </tr>
  <tr>
    <td><img src="docs/images/oven.png" alt="Oven: the racks of the night with their hour, and the first one waiting for the temperature that lets it be packed"></td>
  </tr>
  <tr>
    <td><img src="docs/images/spreadsheets.png" alt="Import and export: a supplier price list, with a question about a name, the prices that would change and what stayed out"></td>
  </tr>
</table>

## Interface

- **Each screen opens with its answer**, in one sentence and large type. Details stay closed until someone opens them.
- **Home shows only what is out of the ordinary**: stock that does not last, an order far from the usual, a holiday, a customer that got less, a night that used more than its recipes. When nothing needs attention, it says so in one line.
- **At most one dark block**: the next thing to do, in brown with a pale yellow button. Ice white, brown and pale yellow come from one list of tokens in `globals.css`, and red is kept for what needs attention.
- **Each item is a card.** Every row of a list, a table or a panel sits on its own white block over the ice-white page, so a name and its number are read together. Its border gets darker under the pointer.
- **A row is a button.** It opens a panel beside the list, or over it on a phone. Nothing is saved before _Save_, leaving with unsaved numbers asks first, and what was saved can be undone.
- **On a phone the menu floats** above the content, rounded, with one icon for each screen. Only the open screen shows its name.
- **Chart titles say what the chart shows**, such as "French roll leads, with 36% of sales". Each chart in Results also opens as a table, and the days of a chart can be read with the arrow keys.
- **Movement is short and says what changed.** Cards and rows arrive in less than half a second each time a screen opens, a saved row lights up, and nothing moves for people who asked their system for less motion.
- Every field and button works with the keyboard, color is never the only signal, and the layout holds from 320 to 1920 px.

## Spreadsheets

The import reads `.xlsx` and `.csv` files that were not made for it. It looks for the names of this bakery's products, ingredients and customers, works out what each column means, and accepts names written another way, tables with titles above them, customers as rows or as columns, and numbers and dates in both notations.

- **It asks instead of guessing.** An unclear column, a similar name, a date that could be two days, a title that names another week or customer, a price three times higher or a stock ten times smaller becomes a question of its own, and a question without an answer stays out.
- **It fills in what is missing from the past.** Download the sales by customer, write the units sold where they are empty and import the file: only past deliveries of this bakery without an answer are taken, and never more than was delivered.
- **It only updates numbers of things that exist.** No text of a file is stored, and nothing is created or deleted. A payroll, or orders of customers this bakery does not have, are refused. A price list of another bakery with the same products looks like one of this bakery, so check the review.
- **Nothing changes before the review.** All the changes are applied together or not at all. What was not used is listed with the reason, and undo keeps what somebody changed later.
- **The export is the template.** It remembers the values it was made with, so an old file cannot bring old numbers back without asking.
- **A file is not trusted.** It is read inside the browser, in a worker that is stopped after 10 seconds, with limits for size, rows and expanded content. Macros, passwords, damaged files and XML entities are refused, and formulas are never evaluated.

## Business rules worth knowing

- A **run** is one production day and every delivery it covers: the next day, and the days without production after it.
- The bakery chooses which nights have production, in _Next nights_. It starts without Sundays, so a Saturday run covers Sunday and Monday. Other dates can be written down as closed or as a holiday of the city, and nothing is baked on December 25th and January 1st.
- New production days count from the next night on. The open night keeps the deliveries it was opened with, and the night right after it cannot be closed, because the bread of the open night only lasts until that day.
- The plan covers at least 7 delivery days and always ends with a whole night.
- Ingredient use is `units × recipe grams ÷ recipe yield`. Batches stay fractional. Picking rounds each ingredient up to the 10 g that the scale can weigh, and purchases round up to whole packs.
- A purchase is needed when what is in stock plus what is on the way does not cover the next 7 delivery days and one more average day.
- The need is added night by night, and a Saturday night uses the ingredients of two deliveries. Each night counts in steps of 100 g, rounded up, so the plan never asks for less than the picking will weigh. The days that an ingredient lasts count only what is on the shelf, because what is on the way cannot be picked yet.
- The last day to buy is the first night that would run short, less the days that the supplier takes. Sundays, December 25th and January 1st do not count as days of the supplier. The days belong to the supplier, so a correction counts for all of its ingredients, and it never moves a purchase that is already on the way. When the last day has passed, the screen says that the purchase can no longer arrive in time, and Home and Inventory keep naming the night that lacks the ingredient until it arrives.
- The value of the week counts each ingredient only up to what the week needs, so what is left of one never hides what is missing of another.
- A delivery is checked by packs and by price. What did not arrive stays on the way, and more packs than ordered, or a price at least 3 times away from the ordered one, are asked about before they are saved.
- When the weight of a pack changes, the site asks for the price of the new pack, and it does not let the weight change while a purchase of that ingredient is on the way. A purchase that the site did not suggest can be written down too.
- Each price keeps the day it was last changed or confirmed. Inventory only speaks about it when a price is more than 30 days old.
- An ingredient costs the last price paid for it. An invoice with the ordered price changes nothing, so a price corrected after the order stays.
- A delivery can be undone until its ingredients are used or counted, or their price changes again.
- What is missing in a count is worth the price from before, even when the same save brings a new price.
- A count at least 3 times away from the balance, and by at least one pack, is asked about before it is saved.
- Averages skip the holidays of the city, the national ones, and also Carnival, Good Friday and Corpus Christi, which are worked out from the date of Easter. In the fictional sales, a holiday sells like a Sunday, and on December 25th and January 1st the supermarkets are closed.
- Orders close at an hour, 13:00 at first, which can be changed at the top of Orders. After it, a change to the night asks once, because the dough is already calculated.
- When a night opens, the site keeps its plan. Orders says when the orders are 15% or more away from it, or when the plan was made by hand. A changed plan can have a short reason, which follows the plan when a production day opens or closes.
- Only bread has a plan. What is sold as a special order stays out of the averages, because it does not come back every week.
- A special order is made on the night before its delivery, and reserves its ingredients on that night from 7 days before the delivery. It never raises the reserve of one day.
- A special order of a regular customer is on top of the usual order or instead of it. When it is instead, that customer leaves the average of that day, so the plan, the purchases and the orders of the night count the bread once.
- Home names a holiday as soon as one of the next 7 delivery days falls on it, while there is still time to buy for it. A payday is named only on the night before its bread is baked.
- What a customer usually sells is the average of its last 4 sales of each bread on the same weekday. It only informs: ordering a little more than it sells is normal.
- **A closed night becomes history.** What was produced, its cost, its price and what each customer received are recorded when the dispatch is confirmed, and reopening the dispatch takes them out. A special order counts as sold, because it was made to order. What the other customers sold stays unknown until somebody writes down what was left, never before the delivery day.
- A Saturday night leaves in one dispatch for two deliveries. What each customer received is divided between the two days in proportion to what it usually receives on each of them, and what stayed in the bakery follows the same division. A special order goes whole to its own day, also when it is instead of the usual one.
- Results end on the last delivery that at least one customer has told about. A customer that has not said what was left stays out of that day, together with what was baked for it. To keep the comparison fair, the percentages leave out that customer and that day in both periods, also when the missing answer is in the period before. Results says how many are missing. In the plan and in its usual sale, the average comes from its other days. Nothing is taken as sold before the customer says so.
- In the plan, a bread is said to sell more or less when its last 2 sales on that weekday are at least 10% away from the 2 before them, and what is usually left appears from 5% of what was delivered.
- An order is unusual from 15% above or below the average of the last 4 orders of that customer on the same weekday. Only the breads are compared, because everything else is made to order. Sales that fall, or losses that rise, are marked from 10%.
- Confirming picking locks the orders and keeps the recipes and the prices of the night, so what changes later never rewrites what was already weighed. Confirming production freezes the cost per unit, at those prices, and the ingredients used above or below those recipes, so a past loss keeps its value.
- A product can be deleted only while no order, special order, plan or movement uses it, and an ingredient only while no recipe, stock, purchase or movement does. What was already sold keeps its name.
- A customer can be deleted only while it has no order in the night and no past sale. A new customer has nothing usual to compare with, so its orders are never called unusual.
- The closed night compares what was picked with what the recipes ask for what was made. From 2% of that cost, the difference is its title, and what was used above the recipes also shows on Home.
- The hours of the oven are counted backwards from the routes: bread leaves the oven in time to cool, to be packed and to be loaded before its route leaves. Each bread has its own cooling time, so a loaf goes in before a roll of the same route. Inside each route the hottest bread goes first, so the oven only cools down along the way, but only when no rack has to start earlier because of it. The night starts as late as it can with 30 minutes to spare for the routes, and always ends before the oven closes.
- The first dough is counted back from the racks. Each bread has its own hours in the cold and its own minutes to warm up, and one mixer makes one dough after the other, for the minutes of the settings or of the recipe, whichever is longer. The panel of the closing time says when the first dough starts, because an order changed after it arrives late. The oven is turned on in time to be hot for the first rack.
- Once the first rack is baked, the next one is compared with the clock. When it is more than 15 minutes late, the screen says so, and Home names every route that will be late, the first to leave first. When nothing was written, the site says that it does not know, instead of saying that the night is late or that it is on time.
- Something can stop in one oven, in all of them, in the dough or in the packing, and each place has its own causes. A stop of the oven moves the racks that were not baked yet: when only one oven stops, the others take its racks. A stop that nobody closed counts until now.
- The capacity of the night compares what each part needs with what it has: the mixer, the shaping, the racks, the cold room, the oven, the cooling racks and the packing. From 90% the part is almost at its limit.
- A rack that passes another one that was not baked asks once. When the night needs more racks than the bakery has, Oven and Home say how many are missing.
- The cold room is right from 3 to 5 °C and the proofing room from 26 to 28 °C. A reading out of that range is asked about, and stays on Home until a good one is written. With racks in the cold, two hours without a reading are a warning.
- A dough can be approved with its temperature, the weight of one piece and a name, and the temperature is offered to the racks that it fills. A bread should rest in the cold from 8 to 16 hours, counted from its dough until it leaves the cold room.
- On a night with two or three deliveries, the orders of a customer are one sum, so each delivery counts as an equal part. The first part has the hour of its route, and the others only have to leave the oven before it closes. The delivery note has one page for each day, divided in the same proportion as the dispatch, with only the lots of that part.
- Writing the temperatures down is optional, and the night closes without them. A temperature out of its range stops that rack until a good one, never the night: before the count is confirmed, the site asks once about the racks that stopped, and about an oven still marked as stopped. Once a temperature, a lost bread or a departure is written, the picking is corrected only after undoing it.
- Once a temperature or a lost bread is written, or the production is counted, the ovens and the routes no longer change for that night, so the racks and their lots stay as they were.
- Bread lost in production is written down with its cause and where it went. It counts at cost, and what was used to make it is not shown as used above the recipes. It can also be written after the count, and then leaves what was produced. What was made and not dispatched is added to the loss without being typed, with the place where it went.
- Bread that may be contaminated can only go to the trash or be kept apart, and dough that went wrong or rose too much is never sold loose or donated. A blocked lot stays on Home, also on the next nights, until somebody writes that it was released or thrown away. The numbers of a closed night do not change.
- Each route keeps, for each delivery day, the hour that it left and, if you want, the name of the driver. On a night with two or three deliveries, the later ones can be written from noon of the day before, and wait on Production below the next night. Both are printed on the delivery note, or stay as empty lines to fill in by hand. "Confirmed by" is only a name on a record, not a login.
- A delivery note lists the last stop first, because it is the first to be loaded. It shows the orders until the production is counted, so the first truck can leave with its paper, and after that what really goes. A rack lost whole leaves the delivery note, together with its lot.
- A lot is the day and the rack, as printed on the label: `1108-05` is rack 5 of the night of August 11. What does not go on a rack has only the day. The search of a lot says "up to" when a customer got less than it ordered, because nobody wrote from which rack the missing bread came.
- A closed night compares its racks with the plan: a rack is on time when it leaves the oven at most 15 minutes late. It shows what was sold only after every customer of that night has said what was left.
- In Results, a night enters when the period reaches the day of its production. Until then, a night that was just closed is in Past nights. An order is complete when nothing that the customer asked for was missing, and the percentage is rounded down, so it only says 100% when every order was. A route is on time when it left at most 15 minutes after its hour. The targets of the production count only the nights that were written down, and say how many.

## Architecture

```mermaid
flowchart LR
  app["app<br/>routes and metadata"] --> features["features<br/>one folder per screen"]
  features --> components["components<br/>shared interface"]
  features --> queries["api<br/>contract and queries"]
  components --> queries
  features --> domain["domain<br/>business rules"]
  features --> files["files<br/>spreadsheet bytes and cells"]
  queries --> client["api/client.ts"]
  client --> demo["api/demo<br/>runs in the browser"]
  client -.-> http["C# API<br/>later"]
  demo --> domain
```

- **`src/domain`** holds the rules as pure functions. No React, no storage, no clock, no language. Each formula exists once and has a test.
- **`src/api`** holds the contract, [`BakeryApi`](src/api/bakery-api.ts). It returns facts such as orders, balances and history. Totals, needs and margins are derived in `domain`.
- **Every correction is one command**: `applyChanges` for numbers, `saveSpecialOrder` for an order with a date, `recordLeftovers` for what a customer did not sell, and `changeCatalog` for a product with its recipe and its new ingredients, for a customer or for the supplier of an ingredient, with the numbers typed in the same panel. The screen sends the value it saw together with the new one, and an old value is refused. So neither a save, nor an undo, nor a spreadsheet can erase newer work in silence.
- **The floor has small commands of its own**: `saveDough` for an approved dough, `recordReading` for the temperature of a rack, `recordLeftCold` for its way out of the cold and `recordRooms` for the rooms, `saveBreadLoss` and `decideHeldBread`, `saveStop`, `saveDeparture`, `recordCleaning`, `saveUpkeep` for the care of the machines, and `savePlant` for the ovens and the routes. Each one saves by itself, because nobody fills in a long form next to an oven.
- **`src/api/demo`** implements the contract in the browser. Commands are pure functions from one state to the next, and the initial data is produced by running those same commands for the day before, so balances and movements cannot disagree.
- **`src/files`** turns the bytes of a spreadsheet into cells and back. What the cells mean is decided in `domain/spreadsheet`.
- **`src/features`** has one folder per screen. Screens never import each other.
- **`src/i18n`** has one typed object per language. A missing or extra text does not compile. Every folder except `domain` and `files` uses it, and it knows only the rules and the error codes.

ESLint enforces the main directions, so a wrong import fails lint, and the CI, instead of waiting for a review.

### Connecting the C# API

1. Implement `BakeryApi` over HTTP, turning error responses into [`ApiError`](src/api/api-error.ts) codes.
2. Return it from [`src/api/client.ts`](src/api/client.ts), the only place that names the demo implementation for the screens. If the API has another address, add it to `connect-src` in [`next.config.ts`](next.config.ts), or the browser will refuse the requests.
3. Remove what only a demonstration needs: _Restore initial data_ in [`shell/restore-demo.tsx`](src/components/shell/restore-demo.tsx) and in the error page, and the query options for offline data in [`app-providers.tsx`](src/components/app-providers.tsx), where retries should be turned on.

The screens and the queries stay as they are. What to know before starting:

- **Some rules will exist in both places.** The server needs its own version of the cost of a recipe, the value of each stock movement, the production calendar with the days that can be planned, the day a purchase arrives, whether a delivery can still be undone or a product deleted, what a night used beyond its recipes, the balance of a dispatch with its losses, the division of a Saturday dispatch between its two deliveries, and the program of the oven, which gives each rack its number.
- **Two reads join the special orders to the night.** `getProductionRun` returns one line for each customer and product, also with 0 units, and includes the special orders made that night, with the id of the order as `customerId`. `getCatalog` includes their customers, with that same id and the segment `special-order`. Without the lines, the ingredients of those orders are not counted; without the customers, the orders of the night cannot be shown.
- **`getPastNights` keeps each night whole**: its run, its floor, the ovens and routes of that day and its special orders, so an old delivery note and an old label never change.
- **Each night keeps its delivery days.** `deliveryDates` is written in the run when the night opens and never worked out again, so a change in `getWorkDays` cannot move a night that is open or closed. Weekdays count from 0, Sunday.
- **Three reads are about the plan of the night.** `getOrderDeadline` brings the hour when orders close and the night whose late changes were already accepted. `getOpeningPlan` brings the plan as it was when the night opened, and `getPlanNotes` the reason of each changed plan.
- **Three reads are the floor.** `getPlant` brings the ovens, the times, the program of each bread and the routes, with the customers in the order of the stops. `getNightFloor` brings the doughs, the temperatures, the lost bread, the stops, the departures, the names of who confirmed, the cleaning and the orders changed after the closing hour, and starts empty on each night. `getPastLosses` brings the losses of the past by cause, and what was only left over has a cause of its own.
- **`getHistory` says what is not known yet.** It includes the deliveries of a night as soon as its dispatch is confirmed. While a customer has not answered, its `soldUnits` of that delivery is `null`, never the units that it received.
- **`changeCatalog` answers with what was stored.** The id that the screen sends for a new customer or a new supplier is only a placeholder, and the server replaces it. Undo uses the answer.
- **The confirmations carry only the production day.** One browser refreshes itself before confirming; a server shared by many people should add a version of the day and refuse an old one with `stale-values`.
- **`onChangeElsewhere`** can return an empty function until the server can push changes.

## Security

In place:

- **Headers**, in the production build. The browser only loads files from this site, and no other site can show the app inside a frame. A `<style>` or a `style` attribute in the server HTML breaks this policy: change the component, not the policy.
- **Addresses.** Every unknown address answers with the same stored 404 page, so invented addresses cannot fill the server.
- **Files.** See [Spreadsheets](#spreadsheets).
- **Commands.** The API refuses items and dates that do not exist, and lists with a missing or repeated row. A refused command changes nothing.
- **Dependencies.** Install scripts never run, and a new version waits seven days (with npm 11.10 or newer). For an urgent fix, use `npm install <package>@<version> --min-release-age=0`. The CI pins every action by commit and checks signatures and known vulnerabilities.

A flood of requests from many computers (DDoS) can only be absorbed by the hosting or its CDN, not by this code. SQL injection has no place to happen until there is a database, and rule 1 below is what prevents it then.

Deliberately not in place: a login, because the data is fictional; and a policy that refuses inline scripts, because static pages need them. Never keep a token in the browser storage: any script of the page can read it.

The checks in the browser prevent mistakes, not attacks, so the C# API must:

1. Use parameterized queries only, and take column names from a fixed list.
2. Authorize every command on the server, never in `src/proxy.ts`.
3. Limit how many requests each user can send, and how large they can be.
4. Repeat every check of items, ranges and dates, and answer with error codes, without internal details.

[`SECURITY.md`](SECURITY.md) explains how to report a vulnerability.

## Decisions

| Decision                                                                | Instead of                   | Why                                                                                                                            |
| ----------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Next.js 16 with Cache Components, every page static                     | A plain single-page app      | Titles and navigation arrive as HTML; only the data waits for the browser                                                      |
| TanStack Query over a typed interface                                   | A global store               | The screens already behave as if the data were remote, including pending and failed changes                                    |
| Invalidate everything after a change                                    | Invalidating query by query  | Fifteen small reads. A forgotten key would show a wrong total, which is worse than a repeated read                             |
| Base UI for the button, tabs, notifications and the dialogs of the menu | A styled component library   | Keyboard and focus behavior come tested; the look stays ours. The editors and their questions use the browser's own `<dialog>` |
| Charts in HTML, CSS and SVG                                             | A chart library              | Four simple shapes, with real tables behind them and our own keyboard reading, cost less than a dependency                     |
| Movement in CSS, with one component that knows when a screen opens      | An animation library         | Everything can be read and clicked from the first frame, and no inline style breaks the security policy                        |
| Own reader and writer for `.xlsx` and `.csv`                            | A spreadsheet library        | The libraries we measured had open vulnerabilities, no limit for the expanded size, or needed a weaker policy                  |
| Recognize a file by the names it contains                               | Asking people to map columns | The names are what makes a file about this bakery; a question appears only when there is a real doubt                          |
| Lucide for the few icons                                                | Drawing them by hand         | Only the icons in use reach the browser                                                                                        |
| Two typed objects for the languages                                     | An i18n library              | Two languages, no translators, and the compiler checks the texts                                                               |
| TypeScript 6                                                            | TypeScript 7                 | The ESLint tooling for Next.js does not accept version 7 yet                                                                   |

## Running it

Requires Node.js 22.18 or newer.

```bash
npm install
npm run dev
```

| Command            | What it does                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------- |
| `npm test`         | Rules and demo API, including every day of a year                                                             |
| `npm run build`    | Production build                                                                                              |
| `npm run test:e2e` | A whole bakery day with the keyboard, spreadsheets out and in, accessibility and security, at 1440 and 360 px |
| `npm run check`    | Lint, types, tests and build                                                                                  |

The browser tests use the production build: run `npm run build` and, the first time, `npx playwright install chromium webkit` before them.

## Known limits

- The data lives in one browser, and clearing the site data starts the demonstration again. A night can be closed until noon of the next day. After that the next night opens with the stock, purchases, prices, special orders, plan and history that exist, and with new fictional orders. While no night was ever closed, the demonstration starts again instead.
- A day when nobody closed the night, or opened the app, gets fictional sales in the history. The stock stays as it was left, a purchase waits to be received, and the special orders of those nights leave the list.
- Numbers counted in Production follow the person between screens and languages, but a reload loses them until the step is confirmed. The browser asks first.
- The Forward button of the browser, or Back pressed again while the question is open, leaves a screen without saving the numbers in its panel.
- The import was tuned with spreadsheets we wrote ourselves, not with files of a real bakery.
- The import does not compare the number of a week, such as "Week 8", with the calendar, nor the day when a price list started. A title with two months, or with only a short month name such as "May" or "Feb", is not compared either. The period above a list of costs is taken as the period of the purchases, unless the title says that the prices were valid until then. It does not see a unit that exists only in the number format of a cell.
- When a customer is written only in the first row of a group, without merged cells, the rows below it are left out and listed. A date with the name of the month becomes a question above the table, and its numbers stay out anywhere else. A title such as "Sales" or "Draft" counts for every list below it on the sheet.
- Recipes, special orders, purchases, production, losses, stock movements, doughs, racks, rooms, stops and stock lots can be exported but not imported. From the past, only the sales still missing are imported. `.xls`, `.xlsb` and `.ods` files are refused.
- The lots of an ingredient are worked out, not scanned: the bakery is taken to use first what expires first, and a lower count to take first what has expired. A lot leads to the nights, breads and customers, but the delivery note does not name the lots of the ingredients. There is no nutrition label.
- An expiry date warns up to 14 days ahead, and only when the plan does not use the lot in time.
- The clock uses the hour when a temperature was written, so a rack written late counts as baked late. The list keeps the planned hour of each rack.
- The warning about missing racks is only for tonight, and counts each rack once, although a real one can be used again.
- A special order on top of the usual one leaves as pickup at the bakery, even when the customer has a route. One instead of the usual counts in the averages of the next weeks, like any other order of that customer.
- The last 14 nights always exist: the ones that nobody closed are worked out from the same fictional history. The nights that you close stay in the browser, up to 90 of them.
- Suppliers follow the usual business days, whatever the bakery chooses for itself. The other dates are single days and do not repeat every year.
- A blocked lot of a night that was never closed is forgotten together with that night.
- A stop of the dough or of the packing is written down and counted, but it does not move the hours of the racks.
- The care of the machines has two fixed tasks, the service of the oven and the cleaning of the cold room. Only their interval can change.
- The stops of a route follow the order in which its customers were added to it, not a map.
- Prices are illustrative, and the margin covers raw material only.
- The bakery, its customers and its suppliers are fictional.

## License

[MIT](LICENSE)
