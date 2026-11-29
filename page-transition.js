(() => {
    const PAGE_TRANSITION_KEY = "site-page-transition";
    const root = document.documentElement;
    const isPageTransition = sessionStorage.getItem(PAGE_TRANSITION_KEY) === "pending";
    const navigationEntry = performance.getEntriesByType("navigation")[0];
    const isRefresh = navigationEntry && navigationEntry.type === "reload";
    const hasVisitedInThisTab = sessionStorage.getItem("site-page-opened") === "true";

    if (isPageTransition) {
        root.classList.add("page-transition-pending");
        sessionStorage.removeItem(PAGE_TRANSITION_KEY);

        const revealPage = () => {
            if (!root.classList.contains("page-transition-pending")) {
                return;
            }

            root.classList.remove("page-transition-pending");
            root.classList.add("page-transition-enter");
        };

        if (pageType(location.pathname) === "content") {
            window.addEventListener("page-content-ready", revealPage, { once: true });
            setTimeout(revealPage, 5000);
        } else {
            window.addEventListener("load", revealPage, { once: true });
        }
    } else if (isRefresh || !hasVisitedInThisTab) {
        root.classList.add("page-entry");
    }

    sessionStorage.setItem("site-page-opened", "true");

    root.addEventListener("animationend", (event) => {
        if (event.animationName === "page-wipe-reveal") {
            root.classList.remove("page-transition-enter");
        }
    });

    function pageType(pathname) {
        if (pathname.endsWith("/content.html")) {
            return "content";
        }

        if (pathname.endsWith("/index.html") || pathname.endsWith("/")) {
            return "home";
        }

        return null;
    }

    let isTransitioning = false;

    document.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)
            || event.defaultPrevented
            || event.button !== 0
            || event.metaKey
            || event.ctrlKey
            || event.shiftKey
            || event.altKey) {
            return;
        }

        const link = event.target.closest("a[href]");
        if (!link || link.target || link.hasAttribute("download")) {
            return;
        }

        const destination = new URL(link.href, location.href);
        const currentPage = pageType(location.pathname);
        const destinationPage = pageType(destination.pathname);
        if (destination.origin !== location.origin
            || !currentPage
            || !destinationPage
            || currentPage === destinationPage
            || destination.pathname === location.pathname) {
            return;
        }

        event.preventDefault();
        if (isTransitioning) {
            return;
        }

        isTransitioning = true;
        root.classList.add("page-transition-leave");
        sessionStorage.setItem(PAGE_TRANSITION_KEY, "pending");

        const delay = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 360;
        setTimeout(() => location.assign(destination.href), delay);
    });
})();
