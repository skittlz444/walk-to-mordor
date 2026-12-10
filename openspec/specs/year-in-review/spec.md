# year-in-review Specification

## Purpose
Defines the public, seasonal year-in-review experience that turns a user's calendar-year walking data into a storyline-aware, shareable story and summary.

## Requirements

### Requirement: Public year-in-review experience

The system SHALL serve an authenticated, full-screen year-in-review experience at `/year-in-review` for the resolved calendar year. The experience SHALL present a title card and the ordered story cards defined by this capability. It SHALL NOT display an "as of" date or partial-year disclaimer. The default year is the current calendar year, or the previous calendar year during January so the completed year is shown. An invalid explicit year SHALL be rejected.

#### Scenario: Authenticated user opens the experience
- **WHEN** an authenticated user opens `/year-in-review`
- **THEN** the experience renders for the current calendar year with the title card and story cards
- **AND** no "as of" date or partial-year disclaimer is shown

#### Scenario: Unauthenticated visitor
- **WHEN** an unauthenticated visitor opens `/year-in-review`
- **THEN** the system requires authentication before rendering the experience

#### Scenario: January default year
- **WHEN** the experience is opened in January without an explicit year
- **THEN** the previous calendar year is shown as the completed review year

#### Scenario: Invalid year
- **WHEN** the request supplies an invalid year
- **THEN** the system rejects it without rendering the experience

### Requirement: Storyline-aware journey position

The system SHALL compute the user's year-start and year-end position, journey percentage, next goal, and milestones from the user's active storyline and storyline-adjusted distance. It SHALL use the storyline's final goal distance as the route total and SHALL NOT use a hard-coded "miles as kilometres" constant. Milestones reached outside the year's cumulative range SHALL NOT be included.

#### Scenario: Default storyline route total
- **WHEN** the user's active storyline is `frodo-sam`
- **THEN** the route total equals the storyline's final goal distance (6422.88 km)
- **AND** the journey percentage is computed from that total

#### Scenario: Distance offset is applied
- **WHEN** the user's storyline offset reflects a carry or reset
- **THEN** the year's start and end positions and journey percentage use the storyline-adjusted distance
- **AND** milestones are selected from the active storyline's goals

#### Scenario: Milestones outside the year
- **WHEN** the user crossed a milestone before the year started or after it ended
- **THEN** that milestone is excluded from the year's milestone list

#### Scenario: Goal-less storyline
- **WHEN** the active storyline has no goals
- **THEN** the route framing is empty and the Road card shows its empty-road copy
- **AND** the rest of the experience still renders

### Requirement: Journey progress framing

The system SHALL label the full-route percentage as progress of the full journey, which includes the return, and SHALL NOT describe it as progress "to Mount Doom". When the active storyline contains a Mount Doom goal, the Road card SHALL show a phase-aware secondary line: before Mount Doom, "x% of the way to Mount Doom"; at or after Mount Doom, "x% of the way home". The secondary line SHALL be omitted when no Mount Doom goal exists.

#### Scenario: Full-route label
- **WHEN** the Road card shows the full-route percentage
- **THEN** the label describes the full journey, not the road to Mount Doom

#### Scenario: Outbound phase
- **WHEN** the year-end position is before Mount Doom
- **THEN** the secondary line shows the percentage of the way to Mount Doom

#### Scenario: Return phase
- **WHEN** the year-end position is at or after Mount Doom
- **THEN** the secondary line shows the percentage of the way home

#### Scenario: No Mount Doom goal
- **WHEN** the active storyline has no Mount Doom goal
- **THEN** the secondary line is omitted

### Requirement: Mount Doom crossing callout

When the user crosses Mount Doom during the review year, the Road card SHALL show a "Mount Doom reached" callout. The return percentage SHALL be presented as the beginning of the journey home so the low return percentage is never shown without that context.

#### Scenario: Crossed Mount Doom this year
- **WHEN** the year-start position is before Mount Doom and the year-end position is at or after it
- **THEN** the Road card shows the crossing callout and the return percentage

#### Scenario: Crossed Mount Doom before the year
- **WHEN** Mount Doom was reached before the review year
- **THEN** the Road card shows the return percentage without the crossing callout

#### Scenario: Mount Doom not reached
- **WHEN** the year-end position is before Mount Doom
- **THEN** no crossing callout is shown

### Requirement: Year-scoped walking statistics

The system SHALL calculate year-scoped totals for distance, active days, longest streak, longest single-day walk, monthly totals including the strongest and quietest month, first and last walk dates, and average distance per active day. The review year is the calendar year, January 1 through December 31. For the current year, the window SHALL end today; for a past year, the full calendar year SHALL be used. Zero-distance entries and future-dated walks SHALL NOT count as active days or streaks.

#### Scenario: Current year with future-dated walks
- **WHEN** the year is the current year and the user has future-dated walks
- **THEN** future-dated walks are excluded from totals, streaks, and active days

#### Scenario: Leap year
- **WHEN** the year is a leap year
- **THEN** 29 February is handled as a valid date and the streak calculation remains correct

#### Scenario: Zero-distance entries
- **WHEN** a user has zero-distance entries
- **THEN** those entries do not count as active days, streaks, or longest walks

#### Scenario: Strongest and quietest month
- **WHEN** the year has at least one active month
- **THEN** the strongest and quietest months are available for The Shape card
- **AND** both are selected from months with at least one active day

### Requirement: Story card sequence

The system SHALL present the title card and the ordered story cards defined by this capability, and the progress indicator SHALL reflect the rendered cards. The Road Ahead return action, the experience's Exit control, and the Escape key SHALL return the reader to the user's saved default view: the map when the `defaultViewMap` preference is set, otherwise the journey list.

#### Scenario: Card order
- **WHEN** the story renders
- **THEN** the cards appear in order: Where the Road Began, The Road, The Shape, Rhythm, The Year in Art, Treasures, Fellowship, Words, A Song for the Road, Community, The Year, Bound, and Road Ahead
- **AND** the seven always-on cards are Where the Road Began, Road, Shape, Rhythm, Treasures, The Year, Bound, and Road Ahead
- **AND** The Year in Art, Fellowship, Words, Song, and Community are conditional

#### Scenario: Returning to the default view
- **WHEN** the reader activates Road Ahead's return action, the top-bar Exit control, or presses Escape
- **THEN** the destination is `/map` when the `defaultViewMap` preference is set, otherwise `/journey`
- **AND** the Road Ahead label follows the destination

#### Scenario: All optional cards have content
- **WHEN** the user has milestone art, a fellowship, a journal entry, an eligible verse, and community data
- **THEN** all twelve story cards render in order
- **AND** The Year, Bound renders immediately before Road Ahead

#### Scenario: No optional cards have content
- **WHEN** the user has no milestone art, fellowship, journal entry, eligible verse, or community data
- **THEN** the seven always-on cards render in order
- **AND** the progress indicator reflects seven story cards

#### Scenario: Community is dormant
- **WHEN** community data is unavailable but the other optional cards have content
- **THEN** the Community card is omitted
- **AND** the remaining eleven story cards renumber and the progress indicator reflects eleven

#### Scenario: One optional card has content
- **WHEN** exactly one optional card has content
- **THEN** only that card is added to the sequence
- **AND** the progress indicator reflects the rendered count

### Requirement: Where the Road Began

The system SHALL show the user's start-of-year milestone and storyline-adjusted position before The Road. When the user had no walks before the review year, it SHALL show the first-step variant using the first walk date. When `user.joinedAt` is present, the first-step variant SHALL also require the account to have joined in the review year, so a veteran whose storyline offset clamps the start position to zero is not mistaken for a first year. The card SHALL be individually shareable.

#### Scenario: Year begins mid-journey
- **WHEN** the user had distance before the review year
- **THEN** the card names the last milestone at or before the year-start position
- **AND** it shows the start position on the active storyline

#### Scenario: First year
- **WHEN** the user had no walks before the review year
- **AND** the user has no `joinedAt`, or joined during the review year
- **THEN** the card uses the first-step variant with the first walk date

#### Scenario: Registered before the year but first walked this year
- **WHEN** the user joined before the review year and has no walks before it
- **THEN** the card keeps the start-of-year milestone framing
- **AND** it does not use the first-step variant, because the account is not new

### Requirement: Rhythm and the longest day

The Rhythm card SHALL carry the year's cadence in its upper half and the year's longest single-day walk in its lower half. The lower half SHALL show the longest day's date, distance, last crossed milestone, and that milestone's painting as a compact art strip, or a typographic block when no milestone was crossed. The card SHALL fill both halves and be individually shareable with the longest-day content.

#### Scenario: Longest day crossed a milestone
- **WHEN** the year's longest walk crossed at least one milestone
- **THEN** the lower half shows the date, distance, the last crossed milestone title, and its painting
- **AND** the upper half still shows active days, best streak, average day, longest day, and active months

#### Scenario: Longest day crossed no milestone
- **WHEN** the year's longest walk crossed no milestone or has no painting
- **THEN** the lower half shows the date and distance in the typographic layout
- **AND** the card still fills its height without blank space

#### Scenario: No walks in the year
- **WHEN** the year has no active days
- **THEN** the card shows its no-data cadence and longest-day copy

### Requirement: The Year in Art

The system SHALL include a conditional grid of curated milestone paintings for goals the user passed in the review year. The selection SHALL prefer visually distinct images and SHALL take at most one image from each visual grouping. The card SHALL render only when at least four curated images are available and SHALL be individually shareable. Selecting a painting SHALL open it in the painting viewer.

#### Scenario: Six curated images
- **WHEN** six curated images are available from the year's milestones
- **THEN** the card shows a 2×3 grid
- **AND** paintings from the editorial primary pool are preferred

#### Scenario: Non-major images
- **WHEN** fewer major images are available than the grid needs
- **THEN** the card fills from other curated groups without taking two from one group

#### Scenario: Four or five curated images
- **WHEN** four or five curated images are available
- **THEN** the card shows a 2×2 grid and keeps the labels readable

#### Scenario: Fewer than four curated images
- **WHEN** fewer than four curated images are available
- **THEN** the card is omitted and the progress indicator updates

### Requirement: Painting viewer

The Year in Art card's paintings SHALL open in a full-screen modal that is not part of the card or its share poster. The modal SHALL be labelled by the painting title, close on Escape, the close control, and a backdrop click, keep keyboard focus inside the dialog while open, and return focus to the painting that opened it.

#### Scenario: Painting opens full screen
- **WHEN** the user selects a painting in the grid
- **THEN** the painting opens in a full-screen modal with its title
- **AND** the modal is not part of the card, so a share poster never includes it

#### Scenario: Closing the painting
- **WHEN** the modal is open and the user presses Escape, activates the close control, or clicks the backdrop
- **THEN** the modal closes
- **AND** focus returns to the painting that opened it

#### Scenario: Focus stays in the modal
- **WHEN** the user presses Tab while the modal is open
- **THEN** focus cycles inside the dialog rather than reaching the story behind it

### Requirement: Quotations fit their card

The Words excerpt and the Song verse SHALL fit inside their card's content area at every supported viewport width. Copy that fits SHALL keep the approved design size; longer copy SHALL reduce its font size, down to a legible minimum, instead of pushing the source line, footer, or card edge out of place. When even the minimum size cannot fit, the quotation area SHALL scroll inside the card rather than overflow it.

#### Scenario: Long journal excerpt on a phone
- **WHEN** the Words excerpt would overflow its content area at the design size
- **THEN** the font size is reduced until the excerpt fits
- **AND** the source line and footer stay inside the card

#### Scenario: Long verse
- **WHEN** the Song verse would overflow its content area at the design size
- **THEN** the verse shrinks down to the legible minimum
- **AND** it never overflows the card

#### Scenario: Short quotation
- **WHEN** the quotation fits at the design size
- **THEN** it is shown at the design size unchanged

#### Scenario: Minimum size still overflows
- **WHEN** the quotation cannot fit even at the legible minimum
- **THEN** the quotation area scrolls inside the card
- **AND** the card's other content stays in place

### Requirement: Conditional card rules

The Fellowship card SHALL render only when the user has an active fellowship with year distance. The Words card SHALL render only when the user wrote a journal entry in the year. A Song for the Road SHALL render only when a passed goal carries a curated positive verse. Community SHALL render only when community data is available.

#### Scenario: Optional content exists
- **WHEN** an optional card has qualifying content
- **THEN** that card is rendered

#### Scenario: Optional content is absent
- **WHEN** an optional card has no qualifying content
- **THEN** that card is omitted and the progress indicator updates

### Requirement: Major milestone classification

The system SHALL classify a milestone as major when it is marked special or, when the threshold data is available, its distance matches a journey achievement badge threshold for the active storyline. The Summary SHALL show only the milestone count.

#### Scenario: Badge thresholds unavailable
- **WHEN** journey badge metadata is unavailable
- **THEN** special milestones remain major and the page still renders

### Requirement: Year in Art ordering

The Year in Art SHALL order curated paintings by the editorial primary pool first, then major status: a painting in the primary pool precedes any painting outside it and takes its position from its index in that pool; the remaining paintings follow, major first, then by distance.

#### Scenario: Primary-pool precedence
- **WHEN** the year contains both primary-pool paintings and major paintings outside the pool
- **THEN** the primary-pool paintings are shown first
- **AND** major status orders only the candidates outside the pool

#### Scenario: Major milestones outside the pool
- **WHEN** no primary-pool paintings remain and the year contains special or badge-covered milestones
- **THEN** those major milestones are shown before non-major milestones

#### Scenario: Fill to the cap
- **WHEN** fewer preferred candidates exist than the card cap
- **THEN** the card fills the remaining slots from other curated milestones

#### Scenario: Badge thresholds unavailable
- **WHEN** journey badge metadata is unavailable
- **THEN** special milestones remain major and the page still renders

### Requirement: Treasures card content

The Treasures card SHALL summarize badges earned and milestones reached during the year, including a compact trials line only when the user completed personal encounters, joined community campaigns, or completed community campaigns. Badge and milestone artwork SHALL use the existing asset pipelines. Up to six badge emblems SHALL show in a three-column grid that wraps to two rows. With no badges, milestones, or trials, the card SHALL render a quiet-year message.

#### Scenario: User has treasures
- **WHEN** the user earned badges, reached milestones, and completed a personal encounter
- **THEN** the card shows the badge and milestone summaries and a trials line

#### Scenario: Campaign completed after joining in a previous year
- **WHEN** the user joined a community campaign before the review year and completed it during the year
- **THEN** the Trials tile and the trials line both report one completed campaign

#### Scenario: Six badges fill two rows
- **WHEN** the user earned six or more badges in the year
- **THEN** the card shows six badge emblems as two rows of three
- **AND** the stats, trials line and footer remain visible without scrolling the card

#### Scenario: Fewer than six badges
- **WHEN** the user earned between one and five badges
- **THEN** the card shows the badges that exist in the same three-column grid
- **AND** it does not render empty badge slots

#### Scenario: Quiet year
- **WHEN** the user has no badges, milestones, or trials for the year
- **THEN** the card renders a quiet-year message instead of an empty list

### Requirement: Optional section resilience

The system SHALL load required journey data before rendering the experience. Badges, fellowships, journals, the curated verse, encounters, campaigns, and community data SHALL be treated as optional sections. A failure in an optional section SHALL NOT fail the response or prevent the always-on cards from rendering; the affected optional card SHALL be omitted or show its documented fallback.

#### Scenario: Badges query fails
- **WHEN** the badges query fails
- **THEN** the response still returns the required journey data
- **AND** the Treasures card renders without badges rather than failing the page

#### Scenario: All optional queries fail
- **WHEN** every optional query fails
- **THEN** the required cards still render
- **AND** the experience does not show a fatal error

### Requirement: A Song for the Road

The system SHALL include a conditional verse card when the user passed at least one goal in the review year that has a curated positive verse in the experience's code-owned verse set. The verse SHALL be selected from that set; an authored `goal_content` row may supply the body when present. The selection SHALL be stable for a given user and year and SHALL NOT reshuffle on refresh. The card SHALL be omitted when no eligible verse exists and SHALL be individually shareable.

#### Scenario: Eligible verse exists
- **WHEN** the user passed a goal this year that carries a curated positive verse
- **THEN** the card shows one verse with its title and attribution
- **AND** the verse comes from a goal inside the year's milestone range

#### Scenario: No eligible verse
- **WHEN** no passed goal carries a curated positive verse
- **THEN** the card is omitted
- **AND** the progress indicator reflects the shorter sequence

#### Scenario: Stable selection
- **WHEN** the user reloads the experience in the same year
- **THEN** the same verse is shown

### Requirement: Community totals

The system SHALL report the community's aggregate year distance and distinct walker count without exposing individual identities. The Community card SHALL render only when aggregate data is available; a dormant or empty aggregate omits the card. The percentile SHALL be included only when the cohort is large enough and the query succeeds; otherwise it is omitted and the totals remain.

#### Scenario: Community data is available
- **WHEN** the community aggregate contains walkers and distance
- **THEN** the Community card shows the aggregate distance and walker count
- **AND** the percentile is shown when available

#### Scenario: Community is dormant
- **WHEN** the community feature is dormant or the aggregate is empty
- **THEN** the Community card is omitted
- **AND** the remaining cards renumber and the progress indicator updates

#### Scenario: Cohort is small
- **WHEN** the cohort is below the minimum
- **THEN** the Community card shows the aggregate distance and walker count without a percentile

#### Scenario: Percentile query fails
- **WHEN** the percentile query fails or times out
- **THEN** the aggregate totals still render and no error is shown to the user

### Requirement: Per-page sharing

Every page, including the title card and The Year, Bound, SHALL expose a share action that produces a 1080×1920 (9:16) image rasterised from that page's visible card. The image SHALL keep the card's layout and copy and SHALL replace the share control with a small `wtm.haydencarson.com` URL in the same top-line position. The system SHALL use native sharing when available, fall back to a download, and show a retryable error if rasterisation fails.

#### Scenario: Share the title page
- **WHEN** the user shares the title page
- **THEN** the generated image is the title card itself, including the cover, chapter, user name, seal, and year
- **AND** the share control is replaced by the `wtm.haydencarson.com` URL

#### Scenario: Share The Road card
- **WHEN** the user shares The Road card
- **THEN** the generated image reproduces the card's route map, start/end labels, distance, and journey framing
- **AND** the share control is replaced by the URL

#### Scenario: Share the Words card
- **WHEN** the user shares the Words card
- **THEN** the generated image reproduces the journal excerpt and its source shown on the card

#### Scenario: Rhythm poster mirrors its card
- **WHEN** the user shares the Rhythm card
- **THEN** the poster shows the same Longest day and Active months figures as the card
- **AND** it includes the longest-day date, distance, crossed milestone, and art strip

#### Scenario: Native share is unavailable
- **WHEN** native share is unavailable
- **THEN** the image is downloaded instead
- **AND** the user sees a confirmation or a retryable error

#### Scenario: Poster omits navigation actions
- **WHEN** the user shares a card that carries a navigation control, such as Road Ahead's return to the default view
- **THEN** the poster omits that navigation control
- **AND** the share control is still replaced by the destination URL

### Requirement: Share posters are card rasters

Every share poster SHALL be produced by rasterising the visible card DOM. There SHALL be no second poster layout: the poster is the card itself with the share control replaced by the destination URL. Posters SHALL be 1080×1920 and SHALL keep the card in a 390×693.333 (9:16) frame inside that canvas, with the card's content fitting without scrolling.

#### Scenario: Every page uses the same mechanism
- **WHEN** the user shares the title card, any story card, or The Year, Bound
- **THEN** the same card-DOM rasteriser produces the image
- **AND** the card's visible copy, artwork, and composition appear unchanged

#### Scenario: Card fits the poster frame
- **WHEN** the card is cloned into the 390×693.333 poster frame
- **THEN** its content height does not exceed the frame height
- **AND** the poster is 1080×1920 with no clipped footer
- **AND** a six-badge grid wraps to two rows of three without clipping the stats, verse or footer

#### Scenario: Assets are embedded
- **WHEN** the card references self-hosted fonts, parchment textures, images, or inline route-map SVG tiles
- **THEN** those assets are embedded as data URIs before rasterisation
- **AND** a failed asset fetch surfaces as a retryable error rather than a partial poster

#### Scenario: Rasterisation fails
- **WHEN** the browser cannot rasterise the card
- **THEN** the share shows a retryable error
- **AND** the system does not fall back to a different poster layout

### Requirement: All-in-one summary

The system SHALL render "The Year, Bound" as the last story card before Road Ahead, in the same 9:16 shell, navigation, and progress as every other card. It SHALL show only key metrics: year distance, full-journey framing, six numbers, up to six badges as two rows of three when available, strongest month, and the verse when available. It SHALL omit the art grid, monthly bars, community, journal excerpts, and other users' names. It SHALL be individually shareable as one 9:16 poster.

#### Scenario: Summary is part of the story flow
- **WHEN** the user advances through the story
- **THEN** The Year, Bound appears immediately before Road Ahead
- **AND** its position is counted in the progress indicator and announced by the carousel

#### Scenario: Six badges fill two rows
- **WHEN** the user earned six or more badges in the year
- **THEN** the Summary shows six badge emblems as two rows of three
- **AND** the strongest month and verse stay inside the card and the 390×693.333 poster frame without clipping

#### Scenario: Fewer than six badges
- **WHEN** the user earned between one and five badges
- **THEN** the Summary shows the badges that exist in the same three-column grid

#### Scenario: Open the summary deep link
- **WHEN** the user opens `/year-in-review/summary`
- **THEN** the story renders with The Year, Bound card active
- **AND** the progress and navigation match the same card in the normal story

#### Scenario: Share the Summary
- **WHEN** the user shares The Year, Bound card
- **THEN** a single 9:16 poster image is produced
- **AND** it contains no journal excerpt or other user's name

#### Scenario: Empty highlights
- **WHEN** the user has no badge art or selected verse
- **THEN** the Summary omits those highlights without empty placeholders

#### Scenario: Zero-value metrics
- **WHEN** a key metric has a zero value
- **THEN** the Summary renders a dash instead of a large zero

#### Scenario: Missing phase percentages
- **WHEN** the route data omits its phase percentages
- **THEN** the Summary renders the full-journey framing without a phase clause
- **AND** it does not throw or blank the rest of the story

### Requirement: Empty and error states

When the user has no walks in the year, the experience SHALL show an intentional empty state that explains there is no chapter yet and links back to logging a walk. A required-data failure SHALL show a retryable error instead of fabricated statistics. A partial-data response SHALL render the available cards normally.

#### Scenario: No walks in the year
- **WHEN** the user has zero walks in the year
- **THEN** the experience shows the empty state and a path to log a walk
- **AND** no share actions are offered

#### Scenario: Required request fails
- **WHEN** the required API request fails
- **THEN** the experience shows a retryable error

#### Scenario: Partial data
- **WHEN** the API returns required data with optional sections missing
- **THEN** the available cards render without an error banner

### Requirement: Entry points and access

The system SHALL expose the experience through the Stats area, a seasonal main-navigation item, and a dismissible seasonal banner on every non-minimal page. The banner SHALL stay dismissed for the season and SHALL NOT mount on the experience or auth pages. The experience SHALL be available to all authenticated users, not only admins.

#### Scenario: Seasonal banner
- **WHEN** the feature is in season and an authenticated user opens any non-minimal app page, such as the journey or stats page
- **THEN** the seasonal banner is shown
- **AND** its call to action opens the full-screen experience
- **AND** dismissing it prevents it from reappearing that season

#### Scenario: Out of season
- **WHEN** the feature is out of season
- **THEN** the banner is not shown

#### Scenario: Full-screen experience
- **WHEN** the user opens `/year-in-review` or `/year-in-review/summary`
- **THEN** the banner is not mounted on that page

#### Scenario: Non-admin user
- **WHEN** a non-admin user opens the Stats area
- **THEN** the Year in Review entry is available

### Requirement: Seasonal navigation entry

During December–January the main navigation SHALL show Year in Review as its own item before Stats, linking to the season year: the ending year in December, the completed previous year in January. From February the item SHALL be absent and Stats SHALL remain the entry. Dismissing the banner SHALL NOT remove the navigation item.

#### Scenario: Seasonal navigation item
- **WHEN** the feature is in season and a reader opens the main navigation
- **THEN** Year in Review is shown as its own item before Stats
- **AND** it links to the season year

#### Scenario: Navigation out of season
- **WHEN** the feature is out of season
- **THEN** no Year in Review item appears in the main navigation
- **AND** the Stats entry still opens the experience

#### Scenario: Banner dismissed
- **WHEN** a reader dismisses the seasonal banner
- **THEN** the navigation item remains available for the rest of the season

### Requirement: Accessible, mobile-first presentation

The experience SHALL be usable on mobile and desktop with touch swipe, tap-to-advance, keyboard navigation, visible focus, and screen-reader card position announcements. It SHALL respect `prefers-reduced-motion` by disabling non-essential animation. Interactive controls SHALL meet the project's minimum touch-target size and contrast requirements.

#### Scenario: Keyboard navigation
- **WHEN** the user navigates with arrow keys
- **THEN** the previous and next cards change and focus remains usable

#### Scenario: Touch swipe
- **WHEN** the user swipes horizontally on a touch device
- **THEN** the card advances or retreats without hijacking vertical scrolling

#### Scenario: Tap to advance
- **WHEN** the user taps the card outside an interactive control
- **THEN** the next card is shown

#### Scenario: Reduced motion
- **WHEN** `prefers-reduced-motion` is enabled
- **THEN** non-essential animation is disabled

#### Scenario: Screen reader position
- **WHEN** a screen reader enters the experience
- **THEN** the current card position and total are announced
