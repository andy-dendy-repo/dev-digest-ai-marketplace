# orders

Small order-handling library. Node >= 22.18 runs the TypeScript sources directly.

- `src/domain/`: pure types and functions. No I/O and no imports from other folders or packages.
- `src/import/`: turns external input into domain values. Zod is used only here.
- Dependency direction: `import` → `domain`, never back.
- Relative imports use the `.ts` extension. Tests live in `test/*.test.ts` and use `node:test`.
- Checks: `npm test` and `npm run typecheck`.
