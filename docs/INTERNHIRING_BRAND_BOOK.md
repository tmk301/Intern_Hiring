# InternHiring — Brand & UI Guidelines for AI Agents

> **AI-readable implementation reference** for coding/design agents working on InternHiring (Codex, Google Antigravity, and similar tools).
>
> **Source:** *Bộ nhận diện thương hiệu — InternHiring*, 16-page PDF, **10/2026**; compiled by inspecting the website repository and example screens in the “MSC Center” workspace.
>
> **Authority:** Reference document, **not confirmed as owner-approved official brand guidelines**. Source observations and proposed standards are distinguished throughout. **Do not treat recommendations as approved assets or policies.**
>
> **Scope:** Frontend implementation, visual consistency, UX copy, visual marketing assets, and review/checklists. Does **not** define backend behavior, new product capabilities, legal claims, or production-ready print profiles.

## 0. How the agent must use this file

### 0.1 Evidence labels

Interpret every rule using these labels:

- **`[OBSERVED]`** — Found in the repository / default interface as inspected in **October 2026**. Might no longer match the current branch or Sanity CMS.
- **`[RECOMMENDED]`** — Proposed conventions from the PDF. Treat as *preferred design defaults* when the task permits, **not** as officially approved specifications.
- **`[UNVERIFIED]`** — Missing, ambiguous, or requiring approval. **Do not invent, infer approval, or manufacture assets or claims.**
- **`[AGENT PROCEDURE]`** — Practical instructions derived for reliable AI implementation. These are instructions for working with this reference, **not assertions that they came directly from the original PDF**.

### 0.2 Priority and conflict handling `[AGENT PROCEDURE]`

1. Follow the user's current task and applicable repository-level instructions.
2. Inspect the **current** project before editing. Prefer existing source-of-truth tokens, components, locale files and CMS configuration over stale assumptions based on the October 2026 snapshot.
3. Use **`[OBSERVED]`** values as reference baselines; use **`[RECOMMENDED]`** values as defaults *only where they do not conflict with the project's current design system or explicit requirements*.
4. If current code/CMS conflicts with this reference, **report the conflict with the relevant file/setting**. Do not silently rebrand, overwrite user-approved changes or bulk-replace values.
5. Do not create missing “official” logo vectors, font files, partner lockups, CMYK values, endorsements, metrics, or recruitment promises.
6. For design changes, preserve behavior, routes, permissions, data binding, translations and responsive layouts unless explicitly asked to change them.
7. Give a short implementation summary: modified files, applied design rules, verification performed, and any unverified assumptions.

### 0.3 Agent completion checklist `[AGENT PROCEDURE]`

- [ ] Checked current tokens/components and CMS-controlled content before editing.
- [ ] Used approved/current project assets where available; no improvised official logo or partner marks.
- [ ] Followed brand palette, typography, spacing and component conventions, or documented a justified exception.
- [ ] Kept Vietnamese/English copy consistent in meaning and checked diacritics.
- [ ] Checked desktop and mobile; tested interactive states, forms and keyboard focus where relevant.
- [ ] Verified contrast, accessible status labels and reduced-motion preference.
- [ ] Ran relevant available checks (build, typecheck, lint, tests and/or visual inspection), stating any unavailable checks accurately.
- [ ] Flagged source-vs-current-project differences and any required approvals.

---

## 1. Brand identity and product context

| Item | Specification | Evidence |
|---|---|---|
| Product name | **InternHiring** — one word; capital **I** and **H** | `[OBSERVED]`, PDF pp. 3, 5 |
| Vietnamese tagline | **Kết nối Sinh viên & Doanh nghiệp** | `[OBSERVED]`, pp. 3–4 |
| English tagline | **Connecting Students & Companies** | `[OBSERVED]`, pp. 3–4 |
| Product category | Bilingual career platform for students exploring internships, part-time jobs and career opportunities | `[OBSERVED]`, p. 3 |
| Mission phrasing | Simplify internship discovery and support career development through a reliable, easy-to-use bilingual platform | `[RECOMMENDED]` concise interpretation of home-page content, p. 3 |
| Editorial positioning | Bilingual recruitment platform for Vietnamese students to discover career opportunities and connect with businesses through verification workflows | `[RECOMMENDED]`, p. 3 |
| Project context | Website introduction references development by students from **HCMUT** and **SGU** during work at **MSC Center** | `[OBSERVED]`, p. 3 |

**Identity rule:** **InternHiring** is the product name. **MSC Center** is project context, **not a substitute product name** and **not an automatic co-brand**. Do not add an MSC Center logo/lockup without authorization. `[RECOMMENDED]`

### User groups and tasks `[OBSERVED]` — PDF p. 3

| Group | Core jobs-to-be-done |
|---|---|
| Students / applicants | Discover jobs, save opportunities, submit a CV, track applications |
| Employers / recruiters | Complete company verification, publish jobs, manage applicants |
| Operations / moderation | Review content, administer the system, support trust and verification |

Do not imply that users are guaranteed placement, that every company is verified, or that features exist without confirming current functionality. `[AGENT PROCEDURE]`

---

## 2. Brand voice and bilingual UX copy

### Tone `[RECOMMENDED]` — PDF p. 4

1. **Clear:** Name the user action, not vague abstract benefits. Prefer verbs such as “Tìm việc”, “Nộp hồ sơ”, “Theo dõi ứng tuyển”.
2. **Encouraging:** Short, active language; make the next step feel achievable.
3. **Trustworthy:** Explain verification and status; make **only verifiable claims**.

**Avoid:** Unsubstantiated phrases equivalent to “công ty hàng đầu”, “đối tác tuyển chọn”, “đặc quyền”, a guaranteed job, or implied guaranteed outcomes. Review any such claim for evidence before publishing. `[OBSERVED warning / RECOMMENDED editing rule]`

### Canonical existing pairs `[OBSERVED]` — PDF p. 4

| Purpose | VI | EN |
|---|---|---|
| Tagline | Kết nối Sinh viên & Doanh nghiệp | Connecting Students & Companies |
| Candidate CTA | Tìm việc ngay | Find jobs now |
| Job CTA | Nộp hồ sơ | Apply |

### Proposed copy samples `[RECOMMENDED]` — PDF pp. 4, 14

**Applicant:**

> **Khám phá cơ hội phù hợp.** Lưu công việc bạn quan tâm, gửi CV và theo dõi hành trình ứng tuyển trong một nơi.
>
> CTA: **Tìm việc ngay**

**Recruiter:**

> **Kết nối đúng ứng viên.** Xác thực doanh nghiệp, đăng tin và quản lý hồ sơ ứng tuyển rõ ràng.
>
> CTA: **Đăng tin tuyển dụng**

**Social media example:**

> **Cơ hội thực tập bắt đầu từ một bước tìm kiếm.**
>
> CTA: **Khám phá việc làm**

**Email example:**

> Xin chào [Tên],
>
> Có cơ hội mới phù hợp với bạn. Xem thông tin công việc, yêu cầu ứng tuyển và thời hạn trong một nơi.
>
> CTA: **Xem công việc**

**Implementation rules `[AGENT PROCEDURE]`:**

- Prefer existing translation keys in `src/locales/vi.json`, `src/locales/en.json`, and relevant CMS content. Do **not** hardcode bilingual strings when the app already supports localization.
- Preserve meaning and information parity across VI/EN; check Vietnamese accent characters and long English strings on mobile.
- Treat `[Tên]`, job names and other personalized fields as **dynamic**, not literal fixed content.
- Do not silently rewrite production copy sourced from Sanity CMS. Check who owns each value.

---

## 3. Logo, wordmark and favicon

### Existing identity `[OBSERVED]` — PDF p. 5

- Main visual mark is the **text wordmark `InternHiring`** in the primary brand blue, in bold weight.
- Favicon is an **`IH`** symbol in a rounded white square.
- A reusable official **vector logo master** was **not located** in the reviewed source.
- The favicon image blue is approximately `#2D5AE5`, **slightly different** from the website token `#2463EB`.

### Usage defaults `[RECOMMENDED]` — PDF p. 5

| Property | Guidance |
|---|---|
| Wordmark text | `InternHiring`, keep capitalization and proportions |
| Safe area | At least the height of the uppercase `I` on every side |
| Minimum screen width | **90 px** |
| Minimum trial print width | **24 mm**, subject to print approval |
| Light background | Primary-blue wordmark |
| Dark-blue background | White reverse wordmark |
| Favicon | Keep `IH` in square; reconfirm master and blue before re-export |

**Do not** stretch the mark, vary its color casually, or attach MSC Center as a lockup without approval. `[RECOMMENDED]`

**Asset handling `[AGENT PROCEDURE]`:** Reuse the repository's existing logo/favicon assets when available. A CSS/text treatment for `InternHiring` can be used to match the existing interface, but must **not** be presented as an official newly designed vector identity.

---

## 4. Color system — digital source tokens

**Source:** HSL tokens reported from `src/index.css` in the October 2026 snapshot. The **hex codes below are the PDF's documented RGB/digital reference**. `[OBSERVED]`, PDF p. 6.

### 4.1 Primary and neutral palette

| Semantic token (agent alias) | HEX | RGB | Intended use | Status |
|---|---|---|---|---|
| `brand-primary` | `#2463EB` | `36,99,235` | Wordmark, main CTA, links, headers | `[OBSERVED]` |
| `brand-dark` | `#0F3EA3` | `15,62,163` | Banner, footer, reverse background | `[OBSERVED]` |
| `brand-light` | `#5C8BF0` | `92,139,240` | Hover/secondary layers and permitted gradients | `[OBSERVED]` |
| `accent-yellow` | `#E7B008` | `231,176,8` | Selective emphasis, highlighted CTA | `[OBSERVED]` |
| `accent-yellow-light` | `#F8CB44` | `248,203,68` | Light yellow emphasis/gradient | `[OBSERVED]` |
| `text-primary` | `#252D37` | `37,45,55` | Body text, especially text on yellow | `[OBSERVED]` |
| `white` | `#FFFFFF` | `255,255,255` | Main surfaces, reversed text on blue | `[OBSERVED]` |
| `surface-subtle` | `#F3F5F7` | `243,245,247` | Secondary background | `[OBSERVED]` |
| `text-secondary` | `#65758B` | `101,117,139` | Muted content | `[OBSERVED]` |
| `border` | `#E1E7EF` | `225,231,239` | Subtle borders | `[OBSERVED]` |

**Hierarchy `[RECOMMENDED]`:** Most surface area uses white / pale gray; blue organizes brand structure and key actions; yellow is a **limited** attention cue, not a replacement for the main palette. Membership screens may use stronger amber/yellow than regular pages. PDF p. 6.

### 4.2 Status colors `[OBSERVED]` — PDF p. 7

| Role | HEX | Usage |
|---|---|---|
| `success` | `#21C45D` | Completed / approved; include readable status text |
| `danger` | `#EF4343` | Errors / deletion; show a specific description |
| `warning` | `#E7B008` | Pending / attention / membership-related emphasis |

Do **not** encode state through color alone; use text, icons and appropriate programmatic semantics. `[RECOMMENDED]`

### 4.3 Contrast and component pairings `[OBSERVED for measured pairs; RECOMMENDED for use]` — PDF p. 7

| Context | Background | Foreground | Source note |
|---|---|---|---|
| Primary CTA | `#2463EB` | `#FFFFFF` | Reported contrast **5.17:1**, AA normal text |
| Highlight CTA | `#E7B008` | `#252D37` | Reported contrast **7.03:1**, AAA normal text |
| Content page | White / pale gray | `#252D37`; links `#2463EB` | Clear hierarchy |
| Hero / banner | Dark blue or image with **light overlay** | White on dark blue; blue on light overlay | Preserve readability |

**Critical:** **Never use white text directly on primary yellow `#E7B008` for regular text.** PDF reports ~**1.98:1** contrast; use dark text `#252D37`. Re-evaluate contrast in the **actual composed UI**, including overlays, disabled states and custom colors. `[RECOMMENDED / AGENT PROCEDURE]`

### 4.4 Known differences and dark mode `[OBSERVED]` — PDF p. 7

- Favicon blue: approximately `#2D5AE5`.
- Certain login/email settings: `#2563EB`.
- Main interface token baseline: `#2463EB`.
- CSS includes a dark palette, but reviewed UI **did not expose a dark-mode switch**.

**Agent action:** Do not normalize these differences globally or add a dark-mode switch without an explicit task. Flag them as potential consistency issues. `[AGENT PROCEDURE]`

### 4.5 Optional CSS alias mapping `[AGENT PROCEDURE]`

The following is an **illustrative mapping, not a demand to replace existing CSS/HSL tokens**. Prefer reusing the project's established design system and naming conventions.

```css
/* Illustrative aliases only; check actual src/index.css first. */
:root {
  --ih-brand-primary: #2463eb;
  --ih-brand-dark: #0f3ea3;
  --ih-brand-light: #5c8bf0;
  --ih-accent-yellow: #e7b008;
  --ih-accent-yellow-light: #f8cb44;
  --ih-text-primary: #252d37;
  --ih-text-secondary: #65758b;
  --ih-surface: #ffffff;
  --ih-surface-subtle: #f3f5f7;
  --ih-border: #e1e7ef;
  --ih-success: #21c45d;
  --ih-danger: #ef4343;
  --ih-warning: #e7b008;
}
```

---

## 5. Typography

### Current fonts `[OBSERVED]` — PDF p. 8

- No embedded proprietary brand font was identified.
- Tailwind used system `font-sans`; **Segoe UI** commonly appears on Windows.
- Maintain legibility in **Vietnamese and English** and avoid thin strokes at very small text sizes.

### Hierarchy and reading comfort

| UI role | Observed website | Proposed convention | Evidence |
|---|---|---|---|
| Hero heading | **48–72 px**, very bold | One prominent hero headline per screen | `[OBSERVED] / [RECOMMENDED]` |
| Section heading | **36–48 px**, bold | Clear section hierarchy | `[OBSERVED] / [RECOMMENDED]` |
| Card heading | **24 px**, semibold | Prefer ≤2 lines when possible | `[OBSERVED] / [RECOMMENDED]` |
| Body copy | **12–14 px** often seen | Prefer **≥16 px** for long reading sections | `[OBSERVED] / [RECOMMENDED]` |
| Label / metadata | **12–14 px** | Maintain contrast and readability | `[OBSERVED] / [RECOMMENDED]` |

**Further recommendations:** Body text line-height **1.45–1.6**, readable line length around **45–75 characters**, usually **2–3 font-weight levels per region**. Avoid all-caps long English paragraphs. Check Vietnamese letters `ă â ê ô ơ ư đ` and mobile wrapping. `[RECOMMENDED]`, p. 8.

**Agent action:** Do not override global typography purely to replicate the PDF's visual examples; preserve existing text scale and introduce targeted improvements if the task warrants it. `[AGENT PROCEDURE]`

---

## 6. Photography, iconography and motion

### Photos `[OBSERVED / RECOMMENDED]` — PDF p. 9

- Default homepage hero used a real-life meeting/workplace scene from `src/assets/msc.jpg` (**1280 × 576** in the inspected source).
- Prefer **real students, teamwork, interviews and collaborative environments**.
- Keep people legible and leave sufficiently calm image space for messaging.
- For text on photography, use a suitable overlay; don't place large text directly over busy visual details.
- `public/placeholder.svg` is a generic fallback, **not** an official branded image.
- Confirm photo usage rights and consent of pictured people before adding/distributing new assets.

### Icons `[OBSERVED / RECOMMENDED]`

- Existing interface uses **Lucide line icons**.
- Keep line weight and size consistent across a hierarchy.
- Combine icons with meaningful visible text or accessible labels; avoid icon-only ambiguity.

### Shape and depth `[OBSERVED]`

| Element | Value / approach |
|---|---|
| Cards | **12 px** radius, subtle border, light blue-tinted shadow |
| Buttons | **8 px** radius |
| Card padding | **24 px** |
| Surfaces | White cards, clear spacing and light borders |

### Motion `[OBSERVED / RECOMMENDED]`

- Card hover may lift slightly and gain a more visible shadow.
- Content may animate into view on scroll; loading state should provide clear feedback.
- Motion should be short, non-obstructive and respect reduced-motion settings.
- No uncontrolled decorative animations or full-screen motion that interferes with tasks. `[AGENT PROCEDURE interpretation]`

---

## 7. Main UI component patterns

### Layout `[OBSERVED]` — PDF pp. 10, 12–13

| Pattern | Existing reference |
|---|---|
| Header | **64 px** height |
| Card radius | **12 px** |
| Button radius | **8 px** |
| Card padding | **24 px** |
| Button height | Approximately **40 px** |
| Responsive nav | Changes into a **sheet-style menu** below the project's `xl` breakpoint |
| Content grid | Moves from one column to two or three columns depending on viewport |
| Login/register | Left informational panel hidden on smaller screens |

**Do not substitute a guessed numerical `xl` breakpoint:** inspect `tailwind.config.ts` and the actual Navbar implementation. `[AGENT PROCEDURE]`

### Navigation `[OBSERVED]` — PDF p. 10

- Wordmark on the left, navigational links through the center, login and register actions on the right in desktop examples.
- Localized visible labels and routes depend on actual app configuration.
- Preserve responsive navigation and auth-aware behavior.

### Buttons and CTAs `[OBSERVED / RECOMMENDED]` — PDF pp. 7, 10, 12

- **Primary:** Blue fill `#2463EB`, white text; specific action name (e.g., **Tìm việc ngay**).
- **Secondary:** Light surface, blue text/outline if that variant exists in the component library.
- **Highlight:** Yellow `#E7B008` with dark `#252D37` text; use sparingly.
- Aim for **one visually dominant action per section**.
- Prefer existing `src/components/ui/button.tsx` variants over ad hoc components.

### Cards `[OBSERVED]` — PDF p. 10

- White panels with subtle border/shadow, clear type hierarchy and sensible spacing.
- Job cards may show: job type badge, position title, company, location, work arrangement, and link to details.
- Verification cards may show: clear **pending verification** status, missing-information explanation and status CTA.
- Treat example job/company names from mockups as **illustrative**, not as live data.

### Forms `[OBSERVED / RECOMMENDED]` — PDF pp. 10, 12

- Keep each input label, hint and **specific error message** near its associated field.
- Describe the action and the reason for any error.
- Use a clearly discoverable primary CTA; show loading, success and failure feedback.
- Maintain mobile form usability and keyboard focus.

---

## 8. Route and feature reference

**Important:** These were **routes reviewed in the October 2026 source**, not a promise that all routes, authorization paths, APIs or live data are presently available. Check `src/App.tsx`, feature files and backend/API. `[OBSERVED]`, PDF p. 13.

| Area | Routes in source snapshot | Relevant UI elements |
|---|---|---|
| Home | `/` | Hero, about, featured jobs, partners, recruitment CTA |
| Jobs | `/jobs`, `/jobs/:jobId` | Search/filter, job cards, detail/sidebar, apply |
| Company | `/companies/:companyId` | Cover, logo, address, map, gallery |
| Public account | `/login`, `/register`, `/reset-password` | Messaging panel, forms, validation/error states |
| Membership | `/purchase`, `/membership` | Amber/yellow plans, checkout, history |
| Applicant | `/profile`, `/applications` | Profile, CV, applications, saved jobs |
| Recruiter | `/recruiter-verification`, `/recruiter` | Verification, KPIs, jobs, applicant records |
| Moderator | `/moderator` | KPIs, approval tables, dialogs |
| Admin | `/admin`, `/admin/users/:userId`, `/admin/company-reviews/:applicationId` | Navigation, data table, profile, settings |
| Redirect/errors | `/auth`, `*` | Login redirect, 404 |

**Additional observations:**

- Source screenshot of `/jobs` showed banner and filters but the job list required API data and was not populated in that local preview. `[OBSERVED]`, p. 12.
- Home hero in an English-language browser showed `InternHiring` and `Connecting Students & Companies`, with real-image background and pale overlay. `[OBSERVED]`, p. 11.
- Content can depend on auth/permissions and dynamic server data. **Never fabricate populated state based only on screenshots.** `[AGENT PROCEDURE]`

---

## 9. Website, CMS and localization workflows

### Project reference paths `[OBSERVED]` — PDF p. 16

| Purpose | Reference file(s) |
|---|---|
| Product name / tagline / copy | `src/locales/vi.json`, `src/locales/en.json`, `src/pages/Home.tsx` |
| Colors / shadows / radius / motion | `src/index.css`, `tailwind.config.ts` |
| Wordmark / responsive navbar | `src/components/ui/Navbar.tsx` |
| Buttons and page-level components | `src/components/ui/button.tsx`, `src/pages/*` |
| Routes / guards | `src/App.tsx` |
| Hero image / favicon | `src/assets/msc.jpg`, `public/favicon.ico` |
| CMS text/content integration | `src/lib/sanityInterfaceText.ts`, `src/components/sanity/*` |

### Implementation protocol `[AGENT PROCEDURE]`

1. **Discover:** Inspect actual project structure; do not assume the above paths still exist.
2. **Trace source-of-truth:** Identify whether displayed text/image/CTA comes from source code, localization files, CMS, or backend.
3. **Plan a localized change:** Reuse tokens/components instead of introducing parallel styles.
4. **Edit minimally:** Avoid broad find/replace across protected routes, auth logic, localization or unrelated pages.
5. **Validate:** Check responsive behavior and translations, including Sanity-generated content if accessible.
6. **Report:** Note updated paths, what was directly tested, and any CMS-only content that cannot be verified in current environment.

### Sanity CMS limitations `[OBSERVED]` — PDF pp. 2, 13, 16

Sanity can change **names, hero images, colors and content in some locations**, as well as text, cards, CTAs and sections. The PDF records **default repository configuration as of October 2026**. **Before publishing or making brand-wide assumptions, compare with current CMS content.**

---

## 10. Communication and non-website layouts

The original PDF's communication layouts are **proposals**, not approved production templates. `[RECOMMENDED]`, PDF pp. 14–15.

### Social posts

- Example format: **1:1** square; adapt dimensions to the destination platform.
- **One message, one CTA, generous whitespace**.
- Prefer blue primary/white/light neutral surfaces and selective yellow emphasis.
- Genuine photo can replace a blue area if usage rights are verified.

### Campaign/notification email

- Clear subject/message structure and one recognizable CTA.
- Name, job and deadline are verified **dynamic data**.
- Do not claim a job recommendation is accurate unless the underlying data supports it.

### Presentation / introduction

- Display **InternHiring** and, where applicable, the existing tagline.
- Communicate bilingual internship/career opportunity positioning; claims must be evidence-backed.

### Print concepts (not production-ready)

| Item | Proposed guidance |
|---|---|
| Business card | Concept size **90 × 50 mm** |
| Letterhead/recruitment docs | Wordmark upper left with clear surrounding space |
| Print content | `#252D37` for body; blue for links/highlights; small yellow accent only |
| Margin | At least **12 mm** |
| Bleed | **3 mm** only if printing artwork to the edge |
| Pre-press | Approve vector master, CMYK/ICC profile for actual printer/material, and printed proof |

**Do not** derive one authoritative CMYK set directly from RGB. Conversion depends on ICC profile, media and print conditions. Do not present mockups as press-ready artwork. `[OBSERVED limitation / RECOMMENDED handling]`, p. 15.

---

## 11. Never assume or invent

These assets/decisions remained **unverified or not supplied** in the source. `[UNVERIFIED]`, PDF pp. 2, 5, 15–16:

- Owner-approved, reusable **official vector logo** and approved reverse versions.
- A proprietary, licensed brand font family.
- An approved, color-matched favicon master (existing favicon blue differed from primary token).
- A complete rights-cleared photo library and individual image permissions.
- Final print templates, ink values, CMYK/ICC specifications and verified print proof.
- Permission to co-brand with **MSC Center** or add partner marks.
- Official approval of the proposed voice, sizing and communication layouts.
- Up-to-date CMS values for every published surface.

**When blocked:** Identify the missing input in the delivery notes, use existing assets/tokens where possible, and avoid inventing an “official” replacement. `[AGENT PROCEDURE]`

---

## 12. Reusable task-specific instructions for an AI agent

### A. When asked to create or redesign a screen

1. Review relevant current source files and the existing UI components.
2. Identify audience (student, recruiter, moderator, admin) and the screen's primary action.
3. Use mostly white/pale-gray surfaces, blue brand structure, and limited yellow emphasis.
4. Reuse the current project's logo/wordmark, typography, button, card, form and icon conventions.
5. Localize UI copy; one dominant CTA per section; no unsupported trust promises.
6. Verify mobile/desktop, keyboard/focus, status feedback, color contrast and motion preferences.
7. Report exceptions and any required CMS or asset approval.

### B. When asked to generate a marketing asset

1. Confirm output aspect ratio and target channel.
2. Build a clear hierarchy with **InternHiring**, one credible message and one CTA.
3. Reuse primary blue / white / dark text / selective yellow; no white text on yellow.
4. Do not create a false official vector logo or add MSC Center/partners without permission.
5. Use only rights-cleared real photography; flag missing authorizations.
6. Keep dynamic claims, contact details and links factual and verifiable.

### C. When asked to perform a design/brand audit

Compare the current implementation against these categories:

- Wordmark + favicon usage and inconsistent blue shades.
- Brand palette + sufficient text/background contrast.
- Font hierarchy, small text size and VI/EN overflow.
- Header/card/button geometry, alignment and responsive behavior.
- Icons, photography, animation, reduced motion.
- Form error/loading/empty/success states with explicit labels.
- CMS/localization drift, images/claims requiring approval.

For each finding, return: **location/path**, **current behavior**, **source basis** (`OBSERVED` or `RECOMMENDED`), **severity**, **suggested change**, and **how to verify**. Never label a proposal as a binding official requirement.

---

## 13. Source and version notes

- **Primary source:** `Bo_nhan_dien_thuong_hieu_InternHiring.pdf`, pp. 1–16, reference dated **October 2026**.
- The document explicitly describes itself as **brand reference compiled from source/frontend** and **does not establish final owner approval** (PDF p. 16).
- Website observations may be out of date due to ongoing repository and **Sanity CMS** changes (PDF p. 2).
- This Markdown reorganizes the PDF into explicit rules and executable checklists. Some agent procedures, aliases and code samples are **derived guidance** rather than verbatim PDF requirements.
- **Keep this file versioned with the project.** Revise documented values when the team verifies new primary source-of-truth or formally approves an updated identity.

### Short instruction to include in an existing `AGENTS.md` (optional)

```md
For any InternHiring UI, content, design, or frontend change, read
`INTERNHIRING_BRAND_AI.md` first. Distinguish observed values from
unapproved recommendations; check current source/CMS before changing tokens,
components, copy, or assets. Do not invent official brand elements.
```
