# Automatic expense categories

Settings → Automatic categories stores a private, account-specific enabled flag and keyword list. New accounts and existing accounts without saved preferences start with the curated defaults. Saving replaces the entire list, so deleting a default (including deleting every rule) persists and future releases do not silently restore it. Rules are not shared with friends or included in person sync payloads.

The starter list has 850 keywords spanning 70 specific leaf categories. Generic “Other” and “Uncategorized” categories intentionally have no starter rules. Users can map their own keywords to any leaf, including these categories. Category icons use consistent colors in the expense form, category picker, history review and expense lists.

## Matching and entry behavior

- Match expense descriptions, not notes. Normalize Unicode width, case, apostrophes, punctuation and whitespace. Latin words need boundaries; Japanese names also match within unspaced Japanese text.
- Each normalized keyword has exactly one category. The API rejects duplicates even when assigned the same category. For example, `Trader Joe’s` and `TRADER JOE'S` are the same keyword.
- Prefer the longest normalized match, then the earliest occurrence in the description. A lexical tie-break makes results independent of rule ordering.
- New expense forms update the category while typing. Choosing a category manually locks that choice, including Uncategorized. “Use automatic category” resumes matching. Existing expense edits preserve their stored category.
- Bulk CSV imports infer only missing categories. Explicit imported categories and manual selections are preserved, including an explicit Uncategorized selection. Automatic rows follow description edits and refreshed settings.
- Native group and non-group create endpoints infer only when `categoryId` is omitted. Explicit `null` or a category ID remains authoritative. Imports, edits, recurring occurrences and sync replays retain their recorded categories.
- Rules are cached in the account's existing IndexedDB mirror for offline entry. Refresh on account load, focus, reconnection and every five minutes. With no cached rules and no connection, use Uncategorized instead of guessing that the account still uses defaults. Saving settings requires a connection; revision checks reject stale overwrites from another device.

## Suggestions and conflicts

**Review suggestions and conflicts** reads up to 5,000 recent categorized expenses already synced to the current account's local mirror. Payments, deleted expenses, uncategorized expenses, and generated copies of repeating expenses are excluded. Descriptions stay on the device during review.

A word is suggested after three distinct expenses in the same category when no rule exists for the word. If the word appears under multiple categories or an existing rule disagrees with history, the conflict shows each category and its expense count. Choosing a category updates the draft. **Save category rules** writes the changes to the account.

## Research and classification choices

Researched on 2026-10-10 using retailer/operator sources. English merchant names, common aliases and Japanese spellings supplement ordinary expense terms. The sources informed merchant/service identities; the category assignments are product choices rather than claims made by these companies.

| Coverage | Primary sources and examples |
| --- | --- |
| US supermarkets | [Kroger history](https://www.thekrogerco.com/about/history/) and [business overview](https://www.thekrogerco.com/about/our-business/); [Albertsons annual report](https://www.sec.gov/Archives/edgar/data/1646972/000164697226000032/aci-20260228.htm) lists Safeway, Vons, Pavilions, Jewel-Osco, Tom Thumb, Shaw's, Haggen and other banners. |
| Singapore supermarkets | [FairPrice Group](https://www.fairpricegroup.com.sg/our-group/fairprice/) covers FairPrice, Finest and Xtra; [Sheng Siong](https://corporate.shengsiong.com.sg/about/); [CS Fresh's mall listing](https://www.capitaland.com/sg/malls/bugisjunction/en/stores/cs-fresh.html). |
| Japanese supermarkets | [AEON group companies](https://www.aeon.info/en/ir/policy/organization/); [Life company overview](https://www.lifecorp.jp/company/) and [store finder](https://store.lifecorp.jp/) include ライフ and ビオラル; [Seven & i history](https://www.7andi.com/en/company/history.html) identifies Ito-Yokado and York-Benimaru; [Gyomu Super](https://www.gyomusuper.jp/gs/index.php) and its [store list](https://gyomusuper.jp/shop/index.php). |
| Food delivery and groceries | [GrabFood](https://food.grab.com/sg/en/download) and [GrabMart](https://www.grab.com/sg/mart/) justify separate service keywords. `GrabFood` → Takeout, `GrabMart` → Groceries, and `Grab` → Rideshare. `Uber Eats` similarly overrides `Uber`. |
| Clothing | [Fast Retailing brands](https://www.fastretailing.com/employment/en/about/brands.html) identifies UNIQLO and GU; use `GU clothing` or `ジーユー` instead of the ambiguous bare abbreviation. |
| Pharmacies | [Welcia store finder](https://store.welcia.co.jp/welcia/?boot_template=1) and [MatsukiyoCocokara corporate profile](https://www.matsukiyococokara.com/en/company/info/) support English and Japanese drugstore names. |
| Trains | [JR East train routes](https://www.jreast.co.jp/e/routemaps/index.html) and [railway operator directory](https://www.jreast.co.jp/en/railway_information_portal/) support JR East, Tokyo Metro and Japanese railway terms. |

The remainder of the starter list combines common expense vocabulary with familiar regional merchants in dining, coffee, utilities, entertainment, transport, shopping, health and household spending. This is a practical starter list, not an exhaustive or popularity-ranked directory.

Deliberate choices to reduce misleading matches:

- Avoid bare `Life`, `OK`, `Giant`, `Apple`, `Shell`, `GO`, `ANA` and `Steam`; use specific names such as `Life supermarket`, `OK Store`, `Giant supermarket`, `Apple Music`, `Shell petrol`, `GO Taxi`, `All Nippon Airways` and `Steam games`.
- Suica is also used for shopping ([JR East](https://www.jreast.co.jp/en/multi/)), so the bare payment method is not assigned to train expenses.
- Mixed retailers are imperfect signals: Costco, convenience stores and Donki default to Groceries; Walmart, Target and Muji default to Shopping. More specific services such as `Walmart Grocery` take precedence. Users can reassign or delete these defaults.
- SplitSmart has both Transportation → Hotel and Travel → Accommodation. Hotel chains use Hotel; Airbnb, hostels and ryokan use Accommodation.
- The matcher deliberately avoids fuzzy matching, regex rules, merchant lookups and network requests per description. A visible category can always be overridden before saving.

Implementation: `src/domain/category-keywords.ts` (matcher), `category-keyword-defaults.ts` (starter list), `category-keyword-settings.ts` (account storage), and `migrations/004_category_keyword_settings.sql`. Tests cover normalized uniqueness, all starter rules, regional examples, ambiguous text, overlap, account isolation, persistence, validation, revision conflicts and expense creation.
