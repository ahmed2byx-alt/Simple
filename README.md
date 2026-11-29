# Make It Simple

Make It Simple is a small, static Arabic RTL website with introductory learning content. It uses plain HTML, CSS, and JavaScript; there is no build step or package manager.

## Project map

| Path | Purpose |
| --- | --- |
| `index.html` | Home page, navigation, about dialog, and topic search/list |
| `content.html` | Subject page shell; the selected subject is passed in the URL |
| `script.js` | Home-page headline rotation and about-dialog behavior |
| `subjects.js` | Subject discovery, home cards, and search |
| `content.js` | Loads a selected subject's text and media gallery |
| `style.css` | Shared layout, responsive styles, and page-specific components |
| `page-transition.js` | Navigation transition between the home and content pages |
| `Subjects/<folder>/` | Subject text and image/video files |
| `logo/` | Shared images and icons |

## Run and verify

Serve the repository root over HTTP and open `index.html` from that server. Do not open the pages with a `file://` URL: subject text and media are loaded with `fetch()`.

The subject list has a host-specific requirement: `subjects.js` fetches the `Subjects/` directory and looks for directory links matching `#files a.icon-directory`. Some static servers do not provide this directory-listing markup. If the home page shows a subject-loading error, check the server response and browser console; loading the HTML alone does not confirm that subject discovery works. Subject pages can be opened with a URL such as `content.html?subject=internet`.

There is no automated test runner configured. After changes, check the affected page in a browser:

1. Confirm the page loads without new console errors.
2. On the home page, verify topic discovery and search when using a compatible host.
3. Open a subject page and verify its title, text, available media, image enlargement, and video controls when present.
4. Verify the rotating home headline still includes `خلّيها بسيطة`, and the about dialog opens and closes with its close button and Escape.
5. Follow the navigation links from home to content and back. Confirm the transition completes and never leaves a full-screen overlay stuck on top; also check with reduced motion enabled.
6. Check the home-page character and tea illustration at desktop and mobile widths. Confirm they remain visible and do not obscure important content or cause unwanted horizontal scrolling.
7. For other layout or interaction changes, test keyboard and mouse use at desktop and mobile widths.
8. Run `git diff --check` to catch whitespace errors.

The page transition, home-page character illustration, subject discovery/search/gallery, about dialog, and user-approved branding/copy are existing features. Check the related markup, scripts, styles, and assets before modifying them; avoid replacing or removing a feature as a side effect of unrelated cleanup.

## Subject content

Each subject lives in a folder under the case-sensitive `Subjects/` directory. Current subjects are `internet`, `computer-basics`, and `programming-basics`. Add or edit:

- `title.txt` for the subject heading and browser title.
- `subject_text.txt` for the subject description.
- Image/video files using the naming pattern recognized in `content.js`: a number, optional `#` for the second gallery column, optional caption in parentheses, optional placement marker, and a supported extension. For example, `1(الراوتر).jpg` displays an image caption. Preserve this format unless the gallery parser is updated too.
- Photo credits and license details in `subject_text.txt`. Keep source links and required attribution with the content; images under share-alike licenses must retain their license when reused or adapted.

Text files and media are loaded at runtime, so they must be served from the same origin as the site.
