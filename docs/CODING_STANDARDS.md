# Eventide coding standards

## Structure and naming

- Use PascalCase for React components and exported types. Use camelCase for functions and hooks and UPPER_SNAKE_CASE for constant configuration.
- Place domain components and types in the feature that owns them. Promote presentation or infrastructure to a shared module when multiple features need the same behavior.
- Separate transport, input validation, business rules, persistence, and presentation. Use the current interfaces and repository methods where they meet the requirement.
- Prefer explicit props and return types at boundaries. Name state after the user action or resource it represents.
- Keep public APIs small. Use composition for slots such as event card actions and dialog content. Extract a hook when it owns a reusable lifecycle or a substantial workflow.
- Use PEP 8 and typed route, service, and repository boundaries in Python. Write comments for transaction order and compatibility decisions that would be easy to undo during maintenance.

## React and TypeScript

Use TypeScript strict checking and treat API JSON as `unknown` until it passes a runtime guard. Pass focused props and use discriminated unions for mutually exclusive states. Derive totals and active selection from data. Use effects for subscriptions, request lifecycle, and browser resources that require cleanup. Ensure requests can be superseded and mutation controls handle repeated clicks before a render.

Use semantic labels, links, buttons, and dialogs. Associate inline errors with their input and expose asynchronous feedback to assistive technology. Check keyboard/focus behavior, the narrowest supported layout, both themes, and reduced motion when changing interactions.

## Formatting and verification

Run `npm run format` for frontend formatting. `npm run format:check`, `npm run lint`, and `npm run typecheck` check the result. Oxlint checks React hook rules and limits the use of untyped values. EditorConfig keeps indentation and file endings consistent across editors.

Write regression tests at the lowest layer that can observe the failure. For API changes, use request and response models plus an integration test of the relevant roles or transaction. For interactive features, query by accessible role or label, check success and recovery, and include asynchronous ordering when it affects correctness. Use isolated databases and synthetic accounts for repeatable runs. Current commands and fixtures are in the [project README](../README.md#quality-checks).
