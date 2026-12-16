# Tillgrove marketing roadmap and competitive position

Working plan, 12 December 2026. This is a set of hypotheses to validate, not evidence of customer demand. Owner, budget, audience geography, traffic and retention are unknown. Assume one founder working 3–5 hours a week and no paid advertising until a usable signed beta and consent-based measurement exist. The owner should correct those assumptions when actual capacity is known.

## Product and constraints

Tillgrove is a Windows desktop ledger in development. A person can work offline with separate workspaces, accounts, transactions, categories, reports, receipts and local backups. The app PIN locks the app but does not encrypt its local data. The current branch has a sample workspace, setup guidance, a recording streak and Buddy. Backup restoration and Windows packaging have been tested, while independent accounting and accessibility review, wider recovery tests, signing and upgrade verification remain open.

The public site currently runs the earlier design. A redesigned branch with a fictional-data demo has been pushed to the separate site repository and awaits review and deployment. Cloud backup, subscriptions and team access are private development work, not public offers. The planned Individual and Business prices are hypotheses until demand and cost are validated. The beta should not promise banking integration, encryption of local files, automatic sync, accountant-approved reports or customer-ready cloud.

## Ideal customer profile to test

**Primary hypothesis:** a Windows-using solo service provider or freelancer who earns from clients, keeps business and personal activity separate, records transactions manually in a spreadsheet or notebook, and wants a simple local overview plus an export to discuss with an accountant. They are comfortable installing a desktop app, work on one main PC and value access without a subscription. This is an initial test segment, not a proven market.

**Trigger:** a new freelance income stream, month-end bookkeeping, a lost spreadsheet or frustration juggling a personal spreadsheet and business expenses.

**Job to be done:** “When I finish work or receive a bill, help me record what happened and see the effect on my balance, so I can find my records and prepare a useful monthly review.”

**First-session success:** with fictional data, the person creates a workspace, adds an account, posts one expense, independently explains the changed balance and makes a local backup. A subsequent session reviews that record and exports a report. Measure actual behavior with permission rather than treating app opens as activation.

**Secondary segment:** a very small Windows-based business with a bookkeeper who will use exports and does not need a simultaneous multi-user ledger. Interview this group separately. Their tax and audit needs may exceed the currently reviewed functionality.

**Not first target:** businesses needing bank feeds, automated tax filing, real-time collaboration or dependable cloud sync. These capabilities are not customer-ready. Accountants can be research partners and potential referrers after they have assessed the outputs, not a substitute for user validation.

## Competitive landscape

Prices and availability vary by country and can change. First-party pages checked 12 December 2026. “Likely advantage” is our inference, not a verified customer reason to buy. No independent usage, revenue, backlink, or search-volume data was available.

| Product and substitute | Observed offer | Likely advantage or moat | Implication for Tillgrove |
| --- | --- | --- | --- |
| Actual Budget | Free, open-source, local-first budgeting. An optional server provides multi-device sync and bank connectivity. [Vision](https://actualbudget.org/docs/vision/) · [Installation](https://actualbudget.org/docs/install/) | Community, MIT code, budgeting workflow and self-hosted sync ecosystem. | Privacy and offline use alone are not unique. Test whether a simple Windows bookkeeping workflow offers distinct value. |
| GnuCash | Free double-entry accounting with small-business functions, reconciliation and reports. [Features](https://www.gnucash.org/features.phtml) | Long-standing accounting capability and an established user community. | Compete on a guided first experience and specific solo-operator workflow, not claims of superior accounting. |
| Moneydance | Desktop personal finance with a one-time purchase option and a separate subscription option that includes bank connections. [Purchase](https://infinitekind.com/purchase) | Established desktop product and financial institution connectivity. | Don’t promise bank feeds. Test whether free offline use and a straightforward business workspace matter to a defined segment. |
| YNAB | Paid budgeting with a method, education and account connections. Published US pricing was US$109/year or US$14.99/month before applicable tax. [Pricing](https://www.ynab.com/pricing) | A recognizable method, education and habitual use. | A mascot and streak do not replicate this. Validate whether a useful weekly bookkeeping routine brings users back. |
| Zoho Books | The US free plan lists invoicing, expenses, vendor management, reconciliation and reports, subject to eligibility limits. [Pricing](https://www.zoho.com/us/books/pricing/) | Breadth, cloud access and integration with a larger product ecosystem. | Be explicit about local operation and current limits. Test whether people prefer offline ownership enough to accept fewer integrations. |
| Spreadsheet, notebook or accountant | A generic substitute, not a single product or a measured competitor offer. | Familiarity and existing user workflows. | Ask what users already do, what breaks, and whether changing tools is worth their effort. |

### Tillgrove’s possible moat

There is **no demonstrated moat yet**. A local-first Windows app, a mascot and free access are reproducible. The strongest hypothesis is a complete, trusted “record → review → back up → accountant handoff” workflow for a narrowly defined user, strengthened by:

1. A tested, understandable first transaction and accurate balance.
2. A reliable backup and restore path with transparent privacy limitations.
3. Accounting-reviewed reports and a documented monthly handoff.
4. Support for the actual file formats and languages of the initial market, based on observed needs.
5. Public issue resolution, useful guides and trustworthy release practices that accumulate over time.

This is a proposition to test. Do not claim accounting approval, encryption, bank sync or unique privacy until those claims are verified. The most valuable competitor advantage may differ by segment and geography.

## Channel plan

| Channel | Person reached | What to publish or do | Gate and measure |
| --- | --- | --- | --- |
| Existing relationships and consent-based interviews | Windows freelancers and solo operators | Ask for a 25-minute observation using fictional data. No pitch until they explain their current workflow. | Goal: 10 interviews. Record invitation count, accepted, completed, and observed task completion. |
| Independent bookkeepers and accountants | People receiving monthly records | Show fictional exports and ask them to identify missing information and errors. | Goal: 3–5 interviews. Do not present feedback as formal accounting approval. |
| Search and educational guides | People searching for an offline Windows expense tracker | Publish practical, original guides with a specific example and clear limitations after the site is approved. | Measure guide visits and download clicks, using the same period. Do not assume search volume or rankings. |
| Relevant communities | Members asking genuine workflow questions | Answer specific questions, disclose affiliation when relevant, and follow each community’s self-promotion rules. | Track helpful conversations and voluntary tester signups. Do not send unsolicited messages or mass-post. |
| GitHub and open-source communities | Technical users who can build or test the app | Publish a clear README, issues for help wanted, reproducible steps and a tested download after release readiness. | Track useful bug reports, first successful builds and contributors, not stars alone. |
| Show HN | Technical early adopters | Share the working product and source when users can try it, with the maker available to answer questions. | Only launch when the build is ready to try. Follow [Show HN guidelines](https://news.ycombinator.com/showhn.html). |
| Product Hunt | Early-adopter audience | Consider after the download, support and onboarding are ready. Prepare demo, screenshots and honest availability. | Use a launch to learn, not as a dependency for product validation. Follow [Product Hunt posting guidance](https://help.producthunt.com/en/articles/479557-how-to-post-a-product). |
| Paid ads | Unvalidated | Hold until a working signed download and evidence of activation and retention exist. | No ad budget assumed. |

## 90-day roadmap

Dates below are relative to the owner approving the plan and availability of the named release gates. They are not promises of a launch date.

### Weeks 1–2: learn and prepare

**Owner:** founder. Review app and site branches and prepare a private beta path. Write an interview script and recruit up to 10 participants through existing relationships and communities that permit requests. Use test accounts, fictional data and explicit permission.

**Deliverables:** interview notes, current-workflow map, list of first-use blockers, accountant feedback on fictional exports. Ask about existing tools, recordkeeping frequency, backup habits, switching costs and what they would do if the PC failed. Avoid asking only whether they “like” the idea.

**Gate:** at least 5 completed interviews and evidence of repeated problems before committing to a narrow message. This is a learning target, not a statistical threshold.

### Weeks 3–4: make the first session work

**Owner:** developer with founder recruiting testers. Fix observed first-use blockers. Continue independent accounting, accessibility, backup and Windows install checks. Add a short, honest guide showing setup, an expense, a balance change and local backup.

**Measure:** for each tester record whether they can independently create an account, post a fictional record, explain the balance, create a backup and restore it. Label failures and follow up; do not compute rates from incomplete sessions.

**Gate:** no unresolved data-loss issue in the tested path. Keep private beta claims clear until independent reviews and signed release checks pass.

### Weeks 5–8: controlled beta and content

**Owner:** founder and developer. Give 5–10 testers a clearly labeled build appropriate to its signing status. Run a second session one week later. Publish the approved site and a verifiable download only when the owner authorizes release. Prepare two useful guides based on real questions, such as “track freelance expenses offline on Windows” and “make and restore a local finance backup.”

**Measure:** installs, completed first sessions, week-one returns and successful backup/restore by tester cohort. Gather voluntary feedback on perceived value and reasons for non-return. Local app data should not be silently sent to analytics.

### Weeks 9–12: choose a repeatable channel

**Owner:** founder. Compare the time spent and qualified conversations from interviews, search content, community participation and GitHub. Run a small willingness-to-pay interview for hosted recovery only after users understand and trust local backups. Collect actual storage, identity and support estimates before making a subscription promise.

**Gate:** choose one channel to continue based on qualified users and repeat usage, not impressions alone. Defer paid acquisition until the first-run path and retention show evidence of value.

## Months 4–12

- **Months 4–6:** fix the top repeated user problems, conduct a second backup drill, and seek independent accounting review. Expand tutorials only when a distinct user question is confirmed.
- **Months 7–9:** if private cloud staging and security reviews pass, test willingness to pay and the complete restore journey with approved testers. The owner still chooses provider, retention behavior and pricing.
- **Months 10–12:** evaluate a paid hosted-backup pilot only after billing, privacy, recovery, support and entitlement tests pass. Evaluate Business seats separately from live shared ledger collaboration.

## Measurements and decisions

- **Acquisition:** qualified beta participants / people contacted, for the same recruitment batch.
- **Activation:** users who complete the defined first-session tasks / users whose first-session observation window has closed.
- **Retention:** activated users who complete a meaningful review or record a real transaction in a closed week-one window / activated users whose week-one window has closed. Use voluntary self-report or explicit opt-in instrumentation.
- **Recovery:** testers who successfully restore the intended fictional backup / testers who attempted a restore, with errors recorded.
- **Revenue:** verified paid customers and net revenue only after payment is operational. Interview interest is not revenue.

Missing inputs: founder availability, audience location, marketing budget, baseline traffic, existing user count, consent and analytics setup, expected cloud costs, and accounting-review availability. Do not invent conversion rates or return-on-spend. Marketing should not encourage extra or fictional financial entries solely to preserve a streak.

## Copy and first tests

- Positioning hypothesis: “A clear Windows ledger for keeping personal and freelance finances organized, even offline.”
- Hook 1: “Know where the money went before month-end.”
- Hook 2: “Keep personal and freelance records in separate workspaces.”
- Hook 3: “Record an expense, see the balance change, and keep a local backup.”
- Interview test: ask the participant to explain the offer in their own words, then perform the sample task.
- Pricing test: after a successful fictional restore, ask what they use today, what failure would cost, and what a hosted recovery service would replace. Do not describe paid cloud as available.

The existing [desktop launch playbook](desktop-launch-playbook.md), [feature tracker](feature-tracker.md) and [release tracker](release-tracker.md) remain the sources for operational details and release gates.
