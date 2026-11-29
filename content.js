const SUBJECT_FILES = {
    title: "title.txt",
    text: "subject_text.txt",
    photoFile: (number, extension, inSecondColumn = false) =>
        `${number}${inSecondColumn ? "#" : ""}.${extension}`,
    photoExtensions: ["jpg", "jpeg", "png", "webp", "svg"],
    videoExtensions: ["mp4", "webm", "ogv"],
    mediaPattern: /^(\d+)(#)?(?:\(([^()]*)\))?([uotid])?\.(jpg|jpeg|png|webp|svg|mp4|webm|ogv)$/i
};

const subjectContent = document.getElementById("subject-content");
const subjectTitleSlot = document.getElementById("subject-title-slot");
const subjectName = new URLSearchParams(window.location.search).get("subject");

function signalPageContentReady() {
    window.dispatchEvent(new Event("page-content-ready"));
}

const aboutTrigger = document.getElementById("about-trigger");
const aboutDialog = document.getElementById("about-dialog");
const closeAboutButton = aboutDialog?.querySelector("[data-close-about]");

if (aboutTrigger && aboutDialog && closeAboutButton) {
    aboutTrigger.addEventListener("click", () => {
        aboutDialog.showModal();
    });

    closeAboutButton.addEventListener("click", () => {
        aboutDialog.close();
    });

    aboutDialog.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            aboutDialog.close();
        }
    });
}

function isSafeSubjectName(name) {
    return Boolean(name && name !== "." && name !== ".." && !/[\/\\\u0000-\u001f]/.test(name));
}

function showLoadError(message, error) {
    if (error) {
        console.error("Failed to load subject files.", error);
    }

    subjectContent.classList.add("subject-load-error");
    subjectContent.textContent = message;
}

if (!subjectContent) {
    throw new Error('Missing "#subject-content" container.');
}

if (!subjectTitleSlot) {
    throw new Error('Missing "#subject-title-slot" container.');
}

if (subjectName !== null && !isSafeSubjectName(subjectName)) {
    showLoadError("لم يتم تحديد موضوع صالح.");
    signalPageContentReady();
} else if (subjectName !== null) {
    const subjectDirectory = new URL(`Subjects/${encodeURIComponent(subjectName)}/`, document.baseURI);

    function subjectFileUrl(fileName) {
        return new URL(encodeURIComponent(fileName), subjectDirectory);
    }

    async function fetchOptionalFile(url) {
        const response = await fetch(url);
        if (response.status === 404) {
            return null;
        }

        if (!response.ok) {
            throw new Error(`Could not load ${url} (${response.status})`);
        }

        return response;
    }

    async function loadText(fileName) {
        const url = subjectFileUrl(fileName);
        const response = await fetchOptionalFile(url);
        if (response && response.headers.get("content-type")?.includes("text/html")) {
            throw new Error(`Expected a text file at ${url}`);
        }

        return response ? (await response.text()).trim() : null;
    }

    async function loadGalleryMedia() {
        const media = {
            firstColumn: [],
            secondColumn: []
        };

        async function loadMediaFile(fileName, details, fromDirectoryListing = false) {
            const url = subjectFileUrl(fileName);
            if (details.mediaType === "video") {
                if (!fromDirectoryListing) {
                    const response = await fetch(url, { method: "HEAD" });
                    if (response.status === 404) {
                        return null;
                    }

                    if (!response.ok) {
                        throw new Error(`Could not load ${url} (${response.status})`);
                    }

                    const contentType = response.headers.get("content-type") || "";
                    if (contentType && !contentType.startsWith("video/")) {
                        throw new Error(`Expected a video at ${url}`);
                    }
                }

                return { ...details, fileName, url: url.href };
            }

            const response = await fetchOptionalFile(url);
            if (!response) {
                return null;
            }

            const contentType = response.headers.get("content-type") || "";
            if (contentType && !contentType.startsWith("image/")) {
                throw new Error(`Expected an image at ${url}`);
            }

            return {
                ...details,
                fileName,
                url: URL.createObjectURL(await response.blob())
            };
        }

        async function loadMediaFromNumber(number, inSecondColumn) {
            const extensions = [...SUBJECT_FILES.photoExtensions, ...SUBJECT_FILES.videoExtensions];
            for (const extension of extensions) {
                const fileName = SUBJECT_FILES.photoFile(number, extension, inSecondColumn);
                const loadedMedia = await loadMediaFile(fileName, {
                    number,
                    caption: "",
                    placement: "u",
                    inSecondColumn,
                    mediaType: SUBJECT_FILES.videoExtensions.includes(extension) ? "video" : "image"
                });
                if (loadedMedia) {
                    return loadedMedia;
                }
            }

            return null;
        }

        async function loadMediaFromDirectoryListing() {
            const response = await fetch(subjectDirectory);
            let listedNames = null;

            if (response.ok && response.headers.get("content-type")?.includes("text/html")) {
                const listing = new DOMParser().parseFromString(await response.text(), "text/html");
                listedNames = Array.from(listing.querySelectorAll("a[href]"))
                    .map((link) => {
                        const fileUrl = new URL(link.getAttribute("href"), subjectDirectory);
                        if (fileUrl.origin !== subjectDirectory.origin
                            || !fileUrl.pathname.startsWith(subjectDirectory.pathname)) {
                            return null;
                        }

                        return decodeURIComponent(fileUrl.pathname.slice(subjectDirectory.pathname.length));
                    });
            // ▼▼▼ إصلاح مؤقت (٢٩ نوفمبر ٢٠٢٦): البداية ▼▼▼
            // لو السيرفر رفض يعرض قائمة ملفات الدرس (403/404) بنقرأ الملف الجديد Subjects/files.json بدلها.
            } else if (response.status === 403 || response.status === 404) {
                const indexResponse = await fetch(new URL("../files.json", subjectDirectory));
                if (indexResponse.ok) {
                    const index = await indexResponse.json();
                    if (!Array.isArray(index) && Array.isArray(index[subjectName])) {
                        listedNames = index[subjectName];
                    }
                }
            }
            // ▲▲▲ إصلاح مؤقت: النهاية ▲▲▲

            if (!listedNames) {
                return null;
            }

            const files = listedNames
                .map((fileName) => {
                    if (!fileName) {
                        return null;
                    }

                    const match = SUBJECT_FILES.mediaPattern.exec(fileName);
                    if (!match) {
                        return null;
                    }

                    const marker = (match[4] || "u").toLowerCase();
                    const extension = match[5].toLowerCase();
                    return {
                        fileName,
                        number: Number(match[1]),
                        inSecondColumn: Boolean(match[2]),
                        caption: (match[3] || "").trim(),
                        placement: marker === "i" ? "d" : marker,
                        mediaType: SUBJECT_FILES.videoExtensions.includes(extension) ? "video" : "image"
                    };
                })
                .filter(Boolean)
                .sort((first, second) =>
                    first.number - second.number
                    || Number(first.inSecondColumn) - Number(second.inSecondColumn)
                );

            if (files.length === 0) {
                return null;
            }

            return Promise.all(files.map(({ fileName, ...details }) =>
                loadMediaFile(fileName, details, true)
            ));
        }

        let listedMedia = await loadMediaFromDirectoryListing();
        if (listedMedia === null) {
            listedMedia = [];
            for (let number = 1; ; number += 1) {
                const [firstColumnMedia, secondColumnMedia] = await Promise.all([
                    loadMediaFromNumber(number, false),
                    loadMediaFromNumber(number, true)
                ]);

                if (!firstColumnMedia && !secondColumnMedia) {
                    break;
                }

                if (firstColumnMedia) {
                    listedMedia.push(firstColumnMedia);
                }

                if (secondColumnMedia) {
                    listedMedia.push(secondColumnMedia);
                }
            }
        }

        listedMedia.forEach((item) => {
            media[item.inSecondColumn ? "secondColumn" : "firstColumn"].push(item);
        });

        return media;
    }

    async function loadSubject() {
        const [title, text, media] = await Promise.all([
            loadText(SUBJECT_FILES.title),
            loadText(SUBJECT_FILES.text),
            loadGalleryMedia()
        ]);

        if (!title && !text && media.firstColumn.length === 0 && media.secondColumn.length === 0) {
            throw new Error(`No subject files found in Subjects/${subjectName}/`);
        }

        if (title) {
            const heading = document.createElement("h1");
            heading.className = "subject-title";
            heading.textContent = title;
            subjectTitleSlot.append(heading);
            document.title = `${title} | Make It Simple`;
        } else {
            subjectTitleSlot.hidden = true;
        }

        const overview = document.createElement("div");
        overview.className = "subject-overview";

        const photoDialog = document.createElement("dialog");
        photoDialog.className = "subject-photo-dialog";
        photoDialog.setAttribute("aria-label", "تكبير الصورة");

        const closeDialogButton = document.createElement("button");
        closeDialogButton.type = "button";
        closeDialogButton.className = "subject-photo-dialog-close";
        closeDialogButton.setAttribute("aria-label", "إغلاق الصورة المكبرة");
        closeDialogButton.textContent = "×";

        const enlargedPhoto = document.createElement("img");
        photoDialog.append(closeDialogButton, enlargedPhoto);
        let openVideoPlaceholder = null;
        closeDialogButton.addEventListener("click", () => photoDialog.close());
        photoDialog.addEventListener("click", (event) => {
            if (event.target === photoDialog) {
                photoDialog.close();
            }
        });
        function getPhotoAspectRatio(image, fileName) {
            if (!/\.svg$/i.test(fileName) && image.naturalWidth > 0 && image.naturalHeight > 0) {
                return image.naturalWidth / image.naturalHeight;
            }

            const bounds = image.getBoundingClientRect();
            if (bounds.width > 0 && bounds.height > 0) {
                return bounds.width / bounds.height;
            }

            if (image.naturalWidth > 0 && image.naturalHeight > 0) {
                return image.naturalWidth / image.naturalHeight;
            }

            return null;
        }

        photoDialog.addEventListener("close", () => {
            if (openVideoPlaceholder) {
                openVideoPlaceholder.placeholder.replaceWith(openVideoPlaceholder.player);
                openVideoPlaceholder.player.classList.remove("subject-video-player--enlarged");
                openVideoPlaceholder = null;
            }
            enlargedPhoto.hidden = false;
            enlargedPhoto.style.removeProperty("--photo-aspect-ratio");
            delete enlargedPhoto.dataset.aspectRatio;
            photoDialog.setAttribute("aria-label", "تكبير الصورة");
        });

                photoDialog.addEventListener("keydown", (event) => {
                    if (event.key === "Escape") {
                        event.preventDefault();
                        photoDialog.close();
                    }
                });

        function createGallery(items, className) {
            const gallery = document.createElement("div");
            gallery.className = className;
            items.forEach(({ url, fileName, number, caption, placement, mediaType }) => {
                const figure = document.createElement("figure");
                const captionPlacement = mediaType === "video"
                    ? (placement === "o" || placement === "t" ? "o" : "u")
                    : placement;
                figure.className =
                    `subject-photo-item subject-photo-item--${captionPlacement} subject-photo-item--${mediaType}`;

                let mediaElement;
                if (mediaType === "video") {
                    const player = document.createElement("div");
                    player.className = "subject-video-player";

                    const video = document.createElement("video");
                    video.className = "subject-video";
                    video.src = url;
                    video.controls = false;
                    video.preload = "metadata";
                    video.playsInline = true;
                    video.setAttribute("aria-label", caption || `${title || subjectName} - ${number}`);
                    video.addEventListener("error", () => {
                        console.error(`Could not load video file: ${fileName}`);
                    });

                    const controls = document.createElement("div");
                    controls.className = "subject-video-controls";

                    const timelineWrap = document.createElement("div");
                    timelineWrap.className = "subject-video-timeline-wrap";

                    const timelineTrack = document.createElement("div");
                    timelineTrack.className = "subject-video-timeline-track";
                    const timelineProgress = document.createElement("div");
                    timelineProgress.className = "subject-video-timeline-progress";
                    const timelineThumb = document.createElement("div");
                    timelineThumb.className = "subject-video-timeline-thumb";
                    timelineTrack.append(timelineProgress, timelineThumb);

                    const timeline = document.createElement("input");
                    timeline.className = "subject-video-timeline";
                    timeline.type = "range";
                    timeline.min = "0";
                    timeline.max = "1000";
                    timeline.value = "0";
                    timeline.setAttribute("aria-label", "موضع الفيديو");

                    const timePreview = document.createElement("span");
                    timePreview.className = "subject-video-time-preview";
                    timePreview.textContent = "0:00";
                    timelineWrap.append(timelineTrack, timeline, timePreview);

                    const playButton = document.createElement("button");
                    playButton.type = "button";
                    playButton.className = "subject-video-control subject-video-control--play";
                    playButton.setAttribute("aria-label", "تشغيل الفيديو");

                    const enlargeButton = document.createElement("button");
                    enlargeButton.type = "button";
                    enlargeButton.className = "subject-video-control subject-video-control--fullscreen";
                    enlargeButton.setAttribute("aria-label", "تكبير الفيديو");
                    enlargeButton.textContent = "⛶";

                    function formatVideoTime(seconds) {
                        const totalSeconds = Math.max(0, Math.floor(seconds || 0));
                        const minutes = Math.floor(totalSeconds / 60);
                        const remainingSeconds = String(totalSeconds % 60).padStart(2, "0");
                        if (minutes >= 60) {
                            return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${remainingSeconds}`;
                        }
                        return `${minutes}:${remainingSeconds}`;
                    }

                    function updateTimePreview(progress) {
                        const boundedProgress = Math.max(0, Math.min(1, progress));
                        const trackWidth = Math.max(0, timeline.clientWidth - 10);
                        timelineWrap.style.setProperty(
                            "--preview-position",
                            `${Math.min(timelineWrap.clientWidth, 5 + trackWidth * boundedProgress)}px`
                        );
                        timePreview.textContent = formatVideoTime(video.duration * boundedProgress);
                    }

                    let timelinePointerOver = false;

                    function updateVideoControls() {
                        playButton.classList.toggle("subject-video-control--play", video.paused);
                        playButton.classList.toggle("subject-video-control--pause", !video.paused);
                        playButton.setAttribute(
                            "aria-label",
                            video.paused ? "تشغيل الفيديو" : "إيقاف مؤقت للفيديو"
                        );
                        timeline.value = Number.isFinite(video.duration) && video.duration > 0
                            ? String(Math.round((video.currentTime / video.duration) * 1000))
                            : "0";
                        const progress = Number(timeline.value) / 1000;
                        timelineTrack.style.setProperty("--progress", `${progress * 100}%`);
                        if (!timelinePointerOver) {
                            updateTimePreview(progress);
                        }
                    }

                    playButton.addEventListener("click", () => {
                        if (video.paused) {
                            video.play().catch((error) => {
                                console.error(`Could not play video file: ${fileName}`, error);
                            });
                        } else {
                            video.pause();
                        }
                    });
                    timeline.addEventListener("input", () => {
                        if (Number.isFinite(video.duration) && video.duration > 0) {
                            const progress = Number(timeline.value) / 1000;
                            video.currentTime = progress * video.duration;
                            timelineTrack.style.setProperty("--progress", `${progress * 100}%`);
                            updateTimePreview(progress);
                        }
                    });
                    timeline.addEventListener("pointermove", (event) => {
                        const bounds = timeline.getBoundingClientRect();
                        if (!bounds.width) {
                            return;
                        }
                        timelinePointerOver = true;
                        const progress = (event.clientX - bounds.left) / bounds.width;
                        updateTimePreview(progress);
                    });
                    timeline.addEventListener("pointerleave", () => {
                        timelinePointerOver = false;
                        updateTimePreview(Number(timeline.value) / 1000);
                    });
                    ["durationchange", "timeupdate", "play", "pause", "ended"].forEach((eventName) => {
                        video.addEventListener(eventName, updateVideoControls);
                    });
                    enlargeButton.addEventListener("click", () => {
                        const placeholder = document.createElement("div");
                        placeholder.className = "subject-video-placeholder";
                        if (video.videoWidth && video.videoHeight) {
                            placeholder.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
                        }
                        player.replaceWith(placeholder);
                        player.classList.add("subject-video-player--enlarged");
                        photoDialog.append(player);
                        photoDialog.setAttribute("aria-label", "تشغيل فيديو مكبر");
                        enlargedPhoto.hidden = true;
                        openVideoPlaceholder = { player, placeholder };
                        photoDialog.showModal();
                    });

                    const controlRow = document.createElement("div");
                    controlRow.className = "subject-video-control-row";
                    controlRow.append(playButton, enlargeButton);
                    controls.append(controlRow, timelineWrap);
                    player.append(video, controls);
                    updateVideoControls();
                    mediaElement = player;
                } else {
                    const image = document.createElement("img");
                    image.className = "subject-photo";
                    image.src = url;
                    image.alt = `${title || subjectName} - ${number}`;

                    const openButton = document.createElement("button");
                    openButton.type = "button";
                    openButton.className = "subject-photo-open";
                    openButton.setAttribute(
                        "aria-label",
                        `تكبير الصورة: ${caption || `${title || subjectName} - ${number}`}`
                    );
                    openButton.append(image);
                    openButton.addEventListener("click", () => {
                        const aspectRatio = getPhotoAspectRatio(image, fileName);
                        if (aspectRatio) {
                            enlargedPhoto.style.setProperty("--photo-aspect-ratio", String(aspectRatio));
                            enlargedPhoto.dataset.aspectRatio = "true";
                        } else {
                            enlargedPhoto.style.removeProperty("--photo-aspect-ratio");
                            delete enlargedPhoto.dataset.aspectRatio;
                        }
                        enlargedPhoto.hidden = false;
                        enlargedPhoto.src = url;
                        enlargedPhoto.alt = image.alt;
                        photoDialog.showModal();
                    });
                    mediaElement = openButton;
                }

                let captionElement = null;
                if (caption) {
                    captionElement = document.createElement("figcaption");
                    captionElement.className = "subject-photo-caption";
                    captionElement.textContent = caption;
                }

                if (captionPlacement === "o" && captionElement) {
                    figure.append(captionElement, mediaElement);
                } else {
                    figure.append(mediaElement);
                }
                if (captionElement && captionPlacement !== "o") {
                    figure.append(captionElement);
                }
                gallery.append(figure);
            });
            return gallery;
        }

        const NAMED_TEXT_COLORS = new Set(["red", "gold", "cyan"]);

        function appendFormattedText(parent, rawText) {
            const tokenPattern = /\{(red|gold|cyan|#[0-9a-fA-F]{3,8}):([^{}]*)\}|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__/gi;
            let lastIndex = 0;
            let match;

            while ((match = tokenPattern.exec(rawText)) !== null) {
                if (match.index > lastIndex) {
                    parent.append(document.createTextNode(rawText.slice(lastIndex, match.index)));
                }

                if (match[1] !== undefined) {
                    const colorSpec = match[1];
                    const span = document.createElement("span");
                    const lowerColor = colorSpec.toLowerCase();
                    if (NAMED_TEXT_COLORS.has(lowerColor)) {
                        span.className = `txt-${lowerColor}`;
                    } else {
                        span.style.color = colorSpec;
                    }
                    appendFormattedText(span, match[2]);
                    parent.append(span);
                } else if (match[3] !== undefined) {
                    const strong = document.createElement("strong");
                    appendFormattedText(strong, match[3]);
                    parent.append(strong);
                } else if (match[4] !== undefined) {
                    const underline = document.createElement("u");
                    appendFormattedText(underline, match[4]);
                    parent.append(underline);
                }

                lastIndex = tokenPattern.lastIndex;
            }

            if (lastIndex < rawText.length) {
                parent.append(document.createTextNode(rawText.slice(lastIndex)));
            }
        }

        const copy = document.createElement("div");
        copy.className = "subject-copy";
        appendFormattedText(copy, text || "");

        const firstGallery = createGallery(media.firstColumn, "subject-gallery");
        overview.append(firstGallery);
        if (media.secondColumn.length > 0) {
            overview.classList.add("has-second-gallery");
            overview.append(createGallery(media.secondColumn, "subject-gallery subject-gallery-secondary"));
        }
        overview.append(copy);
        subjectContent.append(overview);
        if (media.firstColumn.length > 0 || media.secondColumn.length > 0) {
            document.body.append(photoDialog);
        }
    }

    loadSubject()
        .then(signalPageContentReady)
        .catch((error) => {
            showLoadError(`تعذّر تحميل ملفات الموضوع من مجلد Subjects/${subjectName}.`, error);
            signalPageContentReady();
        });
} else {
    signalPageContentReady();
}

