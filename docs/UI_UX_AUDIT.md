# Eventide UI and UX audit

The review covered guest sign-in, registration, both account portals, discovery and category filtering, checkout, ticket history, attendee profiles, organizer setup, and event management. Priorities reflect the impact on task completion and accessibility.

| Priority | Page or component | Original finding and impact | Change delivered | Visible |
| --- | --- | --- | --- | --- |
| High | Checkout | Background controls remained interactive and focus could leave the dialog. Keyboard users could lose their place during purchase. | Native modality and scroll lock, initial focus, Tab cycling, Escape, focus restoration, and guarded pending submission. | Focus ring and ticket feedback |
| High | Checkout | Zero, negative, or excessive quantities could produce apparent totals, and a stale offer could be submitted. | Inline quantity feedback, invalid total placeholder, integer-cent calculation, and refresh/review on a server conflict. | Yes |
| High | Organizer event editor | Controls and event-card actions overflowed at 320px and 360px. | Made grid tracks and inputs shrink safely and allowed card actions to wrap. | At narrow widths |
| High | Ticket cancellation and event deletion | Cancellation ran immediately and deletion used a browser prompt. Users had little opportunity to review consequences. | Themed confirmation dialogs with reversible initial focus, explanatory text, and error recovery. | Yes |
| Medium | Discovery and search | A slower result could replace a newer one. Load failures and empty lists could look alike. | Abortable reads and distinct loading, error, retry, and empty states. | Feedback only |
| High | Workspace notifications | A persistent notification could cover the mobile Account link or other header controls. | Positioned workspace notifications below the content and restricted pointer capture to their action and dismiss controls. | Yes |
| Medium | Carousel | Rotation could continue during interaction. Indicator hit areas were small, and keyboard slide selection was limited. | Rotates only when enabled, pauses during interaction, honors reduced motion, and supports arrow keys, larger controls, and polite announcements. | Controls only |
| Medium | User navigation | Account and tickets were local screen state. Direct links and Back did not restore the expected view. | URL-based navigation, active links, a skip link, and focus on navigated content. | Focus and active state |
| Medium | Auth and profile forms | Duplicate controls and generic error handling made recovery inconsistent. Password visibility and required markers were absent. | Shared controls, password visibility, required markers, autofill attributes, inline validation, and server feedback. | Yes |
| Medium | Event cards and history | Long text could crowd actions, an unavailable poster could render as a broken image, and dates and prices used inconsistent presentation. | Text wrapping, poster fallbacks, semantic dates, and centralized currency and date formatting. | Yes |
| Medium | Ticket history | Past events could still offer cancellation, leading to a predictable server error. | Cancellation availability updates at event start and explains eligibility in the history view. | Yes |
| Low | Profile and organizer forms | A recoverable upload failure required inferring whether the event had saved. | Keep the saved event and selected image visible, explain the partial result, and retry only the pending upload. | Feedback only |

## Visual verification

Chromium captured matching views at 390px and 1440px in both themes, with a fixed locale, time zone, event dataset, and reduced-motion preference. The layout test covered 320, 360, 390, 768, 1024, 1280, 1440, and 1920px. Review the [refactoring report](REFACTORING_REPORT.md) for the captured states and measured outcomes.

Eventide retains its branding, glass surfaces, event accents, type family, and carousel motion. The intended visual changes are form indicators, password controls, focus rings, modal presentation, larger slide targets, and wrapping for small screens and long content. Keyboard and automated accessibility results describe the checked paths. A manual assistive-technology review is still needed for a WCAG 2.2 AA conformance assessment. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/), [W3C carousel pattern](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/), [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

## Proposed visual work

| Priority | Proposal | Evaluation needed |
| --- | --- | --- |
| Medium | Responsive poster variants and organizer crop guidance for uploaded images. | Compare image quality and transferred bytes across desktop, small phones, and older uploads. |
| Low | Explore a compact event-management view for organizers with large inventories. | Validate whether organizers need bulk browsing enough to justify an alternate layout. |
