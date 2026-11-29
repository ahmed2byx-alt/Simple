const SUBJECTS_DIRECTORY = new URL("Subjects/", document.baseURI);
const INITIAL_SUBJECT_LIMIT = 6;

const topicsGrid = document.getElementById("topics-grid");
const topicsCount = document.getElementById("topics-count");
const showAllButton = document.getElementById("show-all-subjects");
const SEARCH_HISTORY_KEY = "digital-literacy-search-history";
const SEARCH_HISTORY_LIMIT = 8;
const SEARCH_STOP_WORDS = new Set([
    "and", "are", "for", "from", "how", "is", "it", "the", "this", "that", "to", "with",
    "الى", "الي", "ان", "او", "بعد", "بين", "ثم", "حتى", "حيث", "عند", "على", "عن",
    "في", "قد", "كان", "كانت", "كل", "كما", "لا", "لذلك", "ما", "مع", "من", "هذا",
    "هذه", "هناك", "هو", "هي", "و", "يمكن", "يتم"
]);

function toArabicDigits(value) {
    return String(value).replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
}

function formatSubjectCount(count) {
    if (count === 1) {
        return "موضوع واحد";
    }

    if (count === 2) {
        return "موضوعان";
    }

    return `${toArabicDigits(count)} مواضيع`;
}

function isSafeSubjectFolder(name) {
    return Boolean(name && name !== "." && name !== ".." && !/[\/\\\u0000-\u001f]/.test(name));
}

function normalizeSearchText(value) {
    return String(value || "")
        .normalize("NFD")
        .replace(/[\u064B-\u065F\u0670]/g, "")
        .replace(/[أإآ]/g, "ا")
        .replace(/ى/g, "ي")
        .replace(/ة/g, "ه")
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

async function fetchOptionalText(url) {
    const response = await fetch(url);
    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error(`Could not load ${url} (${response.status})`);
    }

    if (response.headers.get("content-type")?.includes("text/html")) {
        throw new Error(`Expected a text file at ${url}`);
    }

    return (await response.text()).trim();
}

function stripFormattingMarkers(value) {
    let cleaned = String(value || "");
    let previous;
    do {
        previous = cleaned;
        cleaned = cleaned
            .replace(/\{(?:red|gold|cyan|#[0-9a-fA-F]{3,8}):([^{}]*)\}/gi, "$1")
            .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
            .replace(/__([\s\S]+?)__/g, "$1");
    } while (cleaned !== previous);
    return cleaned;
}

async function readSubject(folder) {
    const subjectDirectory = new URL(`${encodeURIComponent(folder)}/`, SUBJECTS_DIRECTORY);
    const [title, description, fileNames] = await Promise.all([
        fetchOptionalText(new URL("title.txt", subjectDirectory)),
        fetchOptionalText(new URL("subject_text.txt", subjectDirectory)),
        fetchSubjectFileNames(subjectDirectory)
    ]);

    const fullDescription = stripFormattingMarkers(description || "").replace(/\s+/g, " ");
    const summary = fullDescription;
    const summaryLimit = 110;
    const subjectTitle = title || folder;
    const suggestionText = `${subjectTitle} ${fullDescription} ${fileNames}`;

    return {
        folder,
        title: subjectTitle,
        searchText: normalizeSearchText(`${folder} ${suggestionText}`),
        suggestionText,
        summary: summary.length > summaryLimit
            ? `${summary.slice(0, summaryLimit).trimEnd()}…`
            : summary
    };
}

async function fetchSubjectFileNames(subjectDirectory) {
    const response = await fetch(subjectDirectory);
    if (response.status === 403 || response.status === 404) {
        return "";
    }

    if (!response.ok) {
        throw new Error(`Could not list ${subjectDirectory} (${response.status})`);
    }

    if (!response.headers.get("content-type")?.includes("text/html")) {
        return "";
    }

    const listing = new DOMParser().parseFromString(await response.text(), "text/html");
    return Array.from(listing.querySelectorAll("#files a[href]"))
        .map((link) => link.querySelector(".name")?.textContent.trim() || link.title)
        .filter(Boolean)
        .join(" ");
}

function createSubjectCard(subject, index) {
    const card = document.createElement("a");
    card.className = "topic-card";
    card.href = `content.html?subject=${encodeURIComponent(subject.folder)}`;
    card.setAttribute("aria-label", `المزيد عن ${subject.title}`);

    const number = document.createElement("span");
    number.className = "topic-number";
    number.textContent = toArabicDigits(String(index + 1).padStart(2, "0"));

    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = subject.title;

    const description = document.createElement("p");
    description.textContent = subject.summary;

    const tag = document.createElement("span");
    tag.className = "topic-tag";
    tag.textContent = "استكشف الموضوع";

    details.append(title, description, tag);

    const arrow = document.createElement("span");
    arrow.className = "topic-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "←";

    card.append(number, details, arrow);
    return card;
}

async function discoverSubjects() {
    let folders = [];

    // 1. Try server directory listing (works on VS Code Live Server).
    try {
        const response = await fetch(SUBJECTS_DIRECTORY);
        if (response.ok) {
            const listing = new DOMParser().parseFromString(await response.text(), "text/html");
            folders = Array.from(listing.querySelectorAll("#files a.icon-directory"))
                .map((link) => link.querySelector(".name")?.textContent.trim() || link.title);
        }
    } catch (_) {
        // Network error — fall through to index.json below.
    }

    // 2. Fall back to Subjects/index.json (committed manifest, works on any host).
    //    Run generate-index.ps1 before each deploy to keep it up to date.
    if (!folders.length) {
        const indexUrl = new URL("index.json", SUBJECTS_DIRECTORY);
        let indexResponse;
        try {
            indexResponse = await fetch(indexUrl);
        } catch (networkError) {
            throw new Error(`Could not reach ${indexUrl}: ${networkError.message}`);
        }
        if (indexResponse.status === 404) {
            throw new Error(
                "Subjects/index.json not found. Run generate-index.ps1 before deploying."
            );
        }
        if (!indexResponse.ok) {
            throw new Error(`Could not load ${indexUrl} (${indexResponse.status})`);
        }
        folders = await indexResponse.json();
        if (!Array.isArray(folders)) {
            throw new Error("Subjects/index.json must be a JSON array of folder names.");
        }
    }

    folders = folders.filter(isSafeSubjectFolder);
    if (!folders.length) {
        throw new Error("No valid subject folders found in Subjects/index.json.");
    }

    const subjects = await Promise.all(folders.map(readSubject));
    return subjects.sort((first, second) => first.title.localeCompare(second.title, "ar"));
}

function initializeSubjectSearch(subjects) {
    const searchContainer = document.querySelector("[data-subject-search]");
    if (!searchContainer) {
        return;
    }

    const form = searchContainer.querySelector(".site-search-form");
    const input = searchContainer.querySelector(".site-search-input");
    const panel = searchContainer.querySelector(".site-search-panel");
    if (!form || !input || !panel) {
        throw new Error("The subject search form is incomplete.");
    }

    let sessionHistory = [];
    let panelHeightAnimation = null;

    function setPanelVisible(visible) {
        if (!visible && panelHeightAnimation) {
            panelHeightAnimation.cancel();
            panelHeightAnimation = null;
        }
        panel.hidden = !visible;
        input.setAttribute("aria-expanded", String(visible));
    }

    function updatePanelContent(update) {
        const startHeight = panel.hidden ? null : panel.getBoundingClientRect().height;
        if (panelHeightAnimation) {
            panelHeightAnimation.cancel();
            panelHeightAnimation = null;
        }

        update();
        if (startHeight === null || panel.hidden) {
            return;
        }

        const endHeight = panel.getBoundingClientRect().height;
        if (Math.abs(endHeight - startHeight) < 1) {
            return;
        }

        const animation = panel.animate(
            [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
            { duration: 350, easing: "cubic-bezier(.2, .8, .2, 1)" }
        );
        panelHeightAnimation = animation;
        animation.onfinish = () => {
            if (panelHeightAnimation === animation) {
                panelHeightAnimation = null;
            }
        };
    }

    function readSearchHistory() {
        try {
            const storedHistory = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || "[]");
            if (!Array.isArray(storedHistory)) {
                return [];
            }

            return storedHistory
                .filter((query) => typeof query === "string" && query.trim())
                .slice(0, SEARCH_HISTORY_LIMIT);
        } catch (error) {
            console.error("Could not read search history.", error);
            return sessionHistory;
        }
    }

    function rememberSearch(query) {
        const normalizedQuery = normalizeSearchText(query);
        if (!normalizedQuery) {
            return;
        }

        sessionHistory = [
            query.trim(),
            ...readSearchHistory().filter(
                (savedQuery) => normalizeSearchText(savedQuery) !== normalizedQuery
            )
        ].slice(0, SEARCH_HISTORY_LIMIT);

        try {
            localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(sessionHistory));
        } catch (error) {
            console.error("Could not save search history.", error);
        }
    }

    function addPanelHeading(text) {
        const heading = document.createElement("div");
        heading.className = "site-search-section-title";
        heading.textContent = text;
        panel.append(heading);
    }

    function createSubjectLink(subject, query) {
        const link = document.createElement("a");
        link.className = "site-search-option";
        link.href = `content.html?subject=${encodeURIComponent(subject.folder)}`;
        link.setAttribute("role", "option");

        const title = document.createElement("span");
        title.className = "site-search-option-title";
        title.textContent = subject.title;
        link.append(title);

        if (subject.summary) {
            const description = document.createElement("span");
            description.className = "site-search-option-description";
            description.textContent = subject.summary;
            link.append(description);
        }

        link.addEventListener("click", () => rememberSearch(query || subject.title));
        return link;
    }

    function renderSuggestions() {
        const recentSearches = readSearchHistory();
        const seenSuggestions = new Set(recentSearches.map(normalizeSearchText));
        const suggestionLimit = Math.max(0, SEARCH_HISTORY_LIMIT - recentSearches.length);
        const suggestions = [];

        function addSuggestion(query) {
            const normalizedQuery = normalizeSearchText(query);
            if (!normalizedQuery || seenSuggestions.has(normalizedQuery) || suggestions.length >= suggestionLimit) {
                return;
            }

            seenSuggestions.add(normalizedQuery);
            suggestions.push(query);
        }

        subjects.forEach((subject) => addSuggestion(subject.title));
        subjects.forEach((subject) => {
            const terms = subject.suggestionText.match(/[\p{L}\p{N}]+/gu) || [];
            terms.forEach((term) => {
                const normalizedTerm = normalizeSearchText(term);
                if (normalizedTerm.length >= 3
                    && !SEARCH_STOP_WORDS.has(normalizedTerm)
                    && !/^\d+$/.test(normalizedTerm)) {
                    addSuggestion(term);
                }
            });
        });

        updatePanelContent(() => {
            panel.replaceChildren();
            if (recentSearches.length) {
                addPanelHeading("عمليات البحث الأخيرة");
                recentSearches.forEach((query) => {
                    const option = document.createElement("button");
                    option.type = "button";
                    option.className = "site-search-option site-search-option--recent";
                    option.setAttribute("role", "option");
                    option.textContent = query;
                    option.addEventListener("click", () => {
                        input.value = query;
                        input.focus();
                        rememberSearch(query);
                        renderSearchResults(query);
                    });
                    panel.append(option);
                });
            }

            if (suggestions.length) {
                addPanelHeading(recentSearches.length ? "اقتراحات" : "مواضيع مقترحة");
                suggestions.forEach((query) => {
                    const option = document.createElement("button");
                    option.type = "button";
                    option.className = "site-search-option site-search-option--suggestion";
                    option.setAttribute("role", "option");
                    option.textContent = query;
                    option.addEventListener("click", () => {
                        input.value = query;
                        input.focus();
                        rememberSearch(query);
                        renderSearchResults(query);
                    });
                    panel.append(option);
                });
            }

            if (!recentSearches.length && !suggestions.length) {
                addPanelMessage("لا توجد مواضيع للبحث.");
            }

            setPanelVisible(true);
        });
    }

    function addPanelMessage(message) {
        const element = document.createElement("div");
        element.className = "site-search-message";
        element.textContent = message;
        panel.append(element);
    }

    function renderSearchResults(query) {
        const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
        updatePanelContent(() => {
            panel.replaceChildren();
            addPanelHeading("نتائج البحث");

            const matches = subjects.filter((subject) =>
                terms.every((term) => subject.searchText.includes(term))
            );

            if (!matches.length) {
                addPanelMessage("لا توجد مواضيع مطابقة.");
            } else {
                matches.forEach((subject) => panel.append(createSubjectLink(subject, query)));
            }

            setPanelVisible(true);
        });
    }

    input.addEventListener("focus", () => {
        if (input.value.trim()) {
            renderSearchResults(input.value);
        } else {
            renderSuggestions();
        }
    });

    input.addEventListener("input", () => {
        if (input.value.trim()) {
            renderSearchResults(input.value);
        } else {
            renderSuggestions();
        }
    });

    input.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            setPanelVisible(false);
        }
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const query = input.value.trim();
        if (!query) {
            renderSuggestions();
            return;
        }

        rememberSearch(query);
        renderSearchResults(query);
    });

    document.addEventListener("pointerdown", (event) => {
        if (!searchContainer.contains(event.target)) {
            setPanelVisible(false);
        }
    });

}

function showStatus(message, error) {
    if (error) {
        console.error("Could not load subjects.", error);
    }

    if (!topicsGrid) {
        return;
    }

    const status = document.createElement("p");
    status.className = "topics-status";
    status.textContent = message;
    topicsGrid.replaceChildren(status);
}

async function loadSubjects() {
    const subjects = await discoverSubjects();
    initializeSubjectSearch(subjects);

    if (!topicsGrid && !topicsCount && !showAllButton) {
        return;
    }

    if (!topicsGrid || !topicsCount || !showAllButton) {
        throw new Error("Subject listing elements are missing from index.html.");
    }

    topicsCount.textContent = formatSubjectCount(subjects.length);

    if (subjects.length === 0) {
        showStatus("لا توجد مواضيع داخل مجلد Subjects.");
        return;
    }

    const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const topicsSection = document.getElementById("all-topics");
    const heroExploreButton = document.querySelector('.learning-hero a.learning-button[href="#all-topics"]');
    let isExpanded = false;

    function setSubjectsExpanded(expanded) {
        isExpanded = expanded;
        const visibleSubjects = expanded ? subjects : subjects.slice(0, INITIAL_SUBJECT_LIMIT);
        topicsGrid.replaceChildren(
            ...visibleSubjects.map((subject, index) => {
                const card = createSubjectCard(subject, index);
                if (expanded && index >= INITIAL_SUBJECT_LIMIT) {
                    card.classList.add("topic-card--extra");
                }
                return card;
            })
        );

        showAllButton.textContent = expanded ? "عرض مواضيع أقل" : "عرض جميع المواضيع";
        showAllButton.setAttribute("aria-expanded", String(expanded));
    }

    setSubjectsExpanded(false);

    if (subjects.length > INITIAL_SUBJECT_LIMIT) {
        showAllButton.hidden = false;
        showAllButton.addEventListener("click", () => {
            const nextExpanded = !isExpanded;
            setSubjectsExpanded(nextExpanded);
            if (!nextExpanded && topicsSection) {
                topicsSection.scrollIntoView({
                    behavior: prefersReducedMotion() ? "auto" : "smooth",
                    block: "start"
                });
            }
        });
    }

    if (heroExploreButton && topicsSection) {
        heroExploreButton.addEventListener("click", (event) => {
            event.preventDefault();
            if (subjects.length > INITIAL_SUBJECT_LIMIT && !isExpanded) {
                setSubjectsExpanded(true);
            }
            topicsSection.scrollIntoView({
                behavior: prefersReducedMotion() ? "auto" : "smooth",
                block: "start"
            });
        });
    }
}

loadSubjects().catch((error) => {
    showStatus("تعذّر تحميل المواضيع من مجلد Subjects.", error);
    const searchContainer = document.querySelector("[data-subject-search]");
    if (searchContainer) {
        const panel = searchContainer.querySelector(".site-search-panel");
        const input = searchContainer.querySelector(".site-search-input");
        if (panel && input) {
            const message = document.createElement("div");
            message.className = "site-search-message";
            message.textContent = "تعذّر تحميل المواضيع للبحث.";
            panel.replaceChildren(message);
            panel.hidden = false;
            input.setAttribute("aria-expanded", "true");
        }
    }
});

