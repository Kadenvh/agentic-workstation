```markdown
# agentic-workstation Development Patterns

> Auto-generated skill from repository analysis

## Overview
This skill teaches best practices and conventions for contributing to the `agentic-workstation` repository, a TypeScript codebase using React. You'll learn about file naming, import/export styles, commit message patterns, and how to structure and write tests. This guide also provides suggested commands for common workflows.

## Coding Conventions

### File Naming
- Use **camelCase** for file names.
  - Example: `userProfile.tsx`, `dashboardView.ts`

### Import Style
- Use **relative imports** for modules within the project.
  - Example:
    ```typescript
    import { UserProfile } from './userProfile';
    ```

### Export Style
- Use **named exports** (avoid default exports).
  - Example:
    ```typescript
    // userProfile.tsx
    export const UserProfile = () => { ... };
    ```

### Commit Messages
- Follow the **Conventional Commits** specification.
- Use the `feat` prefix for new features.
- Keep commit messages concise (average 37 characters).
  - Example:
    ```
    feat: add user profile component
    ```

## Workflows

### Creating a New Feature
**Trigger:** When adding a new feature to the codebase  
**Command:** `/new-feature`

1. Create a new file using camelCase naming.
2. Implement the feature using TypeScript and React.
3. Use relative imports for any dependencies.
4. Export components/functions using named exports.
5. Write or update relevant tests in a corresponding `*.test.*` file.
6. Commit changes using a conventional commit message with the `feat` prefix.

### Writing Tests
**Trigger:** When adding or updating tests  
**Command:** `/write-test`

1. Create or update a test file matching the pattern `*.test.*` (e.g., `userProfile.test.tsx`).
2. Write tests using the project's preferred (unknown) testing framework.
3. Ensure tests cover new or changed functionality.
4. Run tests locally to verify correctness.

## Testing Patterns

- Test files follow the pattern: `*.test.*` (e.g., `component.test.tsx`).
- The specific testing framework is not detected; follow existing test file patterns.
- Place tests alongside the components or in a dedicated `__tests__` directory if present.

## Commands
| Command         | Purpose                                 |
|-----------------|-----------------------------------------|
| /new-feature    | Scaffold and commit a new feature       |
| /write-test     | Add or update a test file               |
```