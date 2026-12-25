---
name: enforcing-solid-dry
description: Enforces SOLID design principles and the DRY (Don't Repeat Yourself) rule during code generation, refactoring, and pull request reviews. Use whenever writing new modules, designing services/components, refactoring complex logic, or auditing code quality.
---

# SOLID & DRY Engineering Standards

## Workflow

Follow this sequence before finalizing any new code or refactor:

1. **Search First (DRY Check).** Search existing utilities, hooks, services, and types before creating new files or helper functions.
2. **Plan Boundaries (SOLID Check).** Define module responsibilities and interfaces before writing implementation logic.
3. **Implement Minimally.** Write clean, modular code without speculative abstractions (YAGNI).
4. **Verify.** Run existing tests, type-checks, and linters to confirm zero regressions.

---

## Core Rules

### 1. DRY (Don't Repeat Yourself)

- **Single Source of Truth.** Never duplicate business logic, validation schemas, constants, or API mappings across files.
- **Rule of Three.** Extract shared logic into a reusable utility, hook, or base module once a pattern appears three times—or immediately if it represents core domain rules.
- **Avoid Premature Abstraction.** Do not merge two functions just because they look similar if they change for different business reasons.

### 2. SOLID Principles

- **Single Responsibility (SRP).** Each class, module, or component must have one clear reason to change. Separate UI rendering, state management, business rules, and data persistence.
- **Open/Closed (OCP).** Extend behavior via composition, strategy maps, plugins, or higher-order functions rather than editing core switch/if-else chains.
- **Liskov Substitution (LSP).** Subtypes, implementations, and component variants must honor the base contract without throwing unexpected errors or breaking caller assumptions.
- **Interface Segregation (ISP).** Keep interfaces and prop types small and role-specific. Never force consumers to depend on unused fields or methods.
- **Dependency Inversion (DIP).** High-level business logic must depend on abstractions (interfaces/ports/injected callbacks), not concrete database, HTTP, or third-party SDK implementations.

---

## Pre-Completion Checklist

Before finishing your response, verify:

- [ ] No duplicate helper functions, types, or magic constants were introduced.
- [ ] No single file or function mixes transport/UI concerns with core business logic.
- [ ] External dependencies (DB, APIs, SDKs) are decoupled behind clean boundaries.
- [ ] Existing logic was preserved unless refactoring was explicitly requested.
