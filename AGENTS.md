# Instructions for AI contributors

- Read `README.md` before changing the project.
- Check the existing worktree before editing. Preserve all user changes, including untracked files, and avoid unrelated cleanup or broad formatting changes.
- Keep the implementation vanilla HTML, CSS, and JavaScript. Do not add a framework, package manager, or build step unless the user asks.
- Keep the site's Arabic RTL layout and existing accessibility hooks (IDs, labels, and ARIA attributes) intact. Use Egyptian Arabic for new user-facing Arabic copy unless asked otherwise.
- Preserve the current user-approved copy: the rotating center headline includes `خلّيها بسيطة`, the site name is `Make It Simple`, the about dialog credits Ahmed and AI assistance, and the page title does not mention cybersecurity.
- Subject content belongs in `Subjects/<folder>/` data files. Check `subjects.js` and `content.js` before changing the subject folder or media naming conventions.
- Use one appropriate file format per graphic in `Subjects/<folder>/` (prefer clean, distinct `.svg` illustrations for diagrams, or a single unique `.jpg`/`.png`/`.webp` when appropriate). Do not add multiple formats or duplicate card-style images just to demonstrate extensions.
- Subject media files must follow the naming pattern `<number>(<Arabic caption>)u.<ext>` — always use the `u` placement suffix (caption under) and never use the `#` second-column prefix. Number sequentially starting from 1 with no gaps. This keeps every subject gallery consistent and predictable.
- The subject index depends on directory-listing markup from the hosting server. Do not hide discovery failures with a success-looking fallback; report the limitation if a proposed change depends on a different host.
- Treat the home-page character illustration as a feature, not disposable decoration: preserve its markup in `index.html`, its `.character_*`/`.tea_img` styles in `style.css`, and the `logo/tea.png` asset. After layout changes, check that it remains visible and does not cover content at desktop and mobile widths.
- Treat page transitions as a working interaction. Keep `page-transition.js` coordinated with the transition classes in `style.css`, the `site-page-transition` session key, and the `page-content-ready` event. Verify navigation from home to content and back, including that the page is not left covered by the transition overlay; retain reduced-motion behavior.
- Preserve the existing subject cards/search behavior and the subject-page media gallery, including image enlargement and video controls. Check the relevant browser interactions when changing `subjects.js`, `content.js`, or their CSS.
- Subject cards on the home page have a `transform: scale(1.03)` hover animation with a spring easing (`cubic-bezier(0.34, 1.56, 0.64, 1)`). Keep this in `.topic-card:hover` and `.topic-card:focus-visible` and preserve the `prefers-reduced-motion` override that disables it.
- There is no automated test runner. Follow the manual browser checks in `README.md`, and run `git diff --check` after edits.
