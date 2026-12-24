# Enforcing the mechanical rules with ESLint

Propose this when a project wants the import rules enforced; adding lint rules to someone's
repository is their decision. The snippet uses only ESLint core rules (flat config) and assumes
the default folders and the `@/` alias. Adapt both.

```js
// eslint.config.mjs
const deepRelative = {
  regex: "^(\\.\\./)+(.*/)?(lib|components)(/|$)",
  message: "Import lib/ and components/ through the @/ alias, not a relative path.",
};
const noRoutes = {
  regex: "^(@/|(\\.\\./)+)app(/|$)",
  message: "Shared code must not import from a route. Promote the shared piece instead.",
};
const noSharedComponents = {
  regex: "^@/components/(?!ui(/|$))",
  message: "This tier must not import app components.",
};
const restrict = (...patterns) => ({ "no-restricted-imports": ["error", { patterns }] });

export default [
  // …the project's existing config…
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      ...restrict(deepRelative),
      "no-restricted-syntax": [
        "error",
        { selector: "ExportAllDeclaration", message: "No `export *` barrels: re-export by name." },
      ],
    },
  },
  { files: ["src/components/**/*.{ts,tsx}"], rules: restrict(deepRelative, noRoutes) },
  {
    files: ["src/lib/**/*.{ts,tsx}", "src/components/ui/**/*.{ts,tsx}"],
    rules: restrict(deepRelative, noRoutes, noSharedComponents),
  },
];
```

- **Later blocks replace a rule's options, they don't merge them.** That is why each block lists
  every pattern it needs. If the project already configures `no-restricted-imports`, extend its
  list instead of adding a block that silently drops it.
- The snippet needs a TypeScript parser, which the project's existing config normally sets up.
- "A route never imports another route's private components" needs zones:
  [`import/no-restricted-paths`](https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-restricted-paths.md)
  or [eslint-plugin-boundaries](https://www.jsboundaries.dev/docs/overview/).
- Hook misuse is covered by `eslint-plugin-react-hooks`.

Placement, splitting, strings and tokens stay review-time judgement.
