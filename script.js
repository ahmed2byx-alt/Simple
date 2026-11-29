const welcomeWords = ["تعلّم", "اكتشف", "تدرّب", "خلّيها بسيطة", "ممتع", "مفيد", "مبتكر", "مثير", "شيّق", "مذهل", "رائع"];

let wordNum = 0

const welcome = document.getElementById("welcome")

const aboutTrigger = document.getElementById("about-trigger");
const aboutDialog = document.getElementById("about-dialog");
const closeAboutButton = aboutDialog.querySelector("[data-close-about]");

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


setInterval(() => {
    wordNum = (wordNum + 1) % welcomeWords.length
    welcome.textContent = welcomeWords[wordNum]
}, 1000);

/* إصلاح مؤقت (٢٩ نوفمبر ٢٠٢٦): تنظيم ذكي حوالين الشخصية (زي التفاف النص في Word).
   بيقيس مكان الشخصية الحقيقي وآخر المحتوى:
   - لو الشخصية واقفة على الكروت وفيه عرض كفاية: بيزق الكروت والزرار بعيد عنها
     (--character-inset) والمحتوى بيكمل جنبها، من غير مسافة فاضية.
   - لو مفيش عرض كفاية: بيحط مسافة تحت المحتوى على قد التداخل (--character-clearance).
   - لو الشخصية مش على المحتوى خالص: مفيش أي مسافة.
   الشخصية نفسها متلمستش خالص.
   لو عايز تلغيه: امسح البلوك ده والبلوك اللي في آخر style.css */
(function () {
    try {
        var main = document.querySelector(".main-content");
        var layout = document.querySelector(".learning-layout");
        var character = document.querySelector(".character_body");
        if (!main || !layout || !character) return;

        var GAP = 16;
        var WRAP_MAX_VIEWPORT = 850;
        var WRAP_MIN_WIDTH = 420;
        var PARTS = ".character_head, .character_body_main, .character_right_hand, .character_right_hand_buttom, .character_left_hand, .character_left_hand_buttom, .character_right_leg, .character_right_leg_buttom, .character_left_leg, .character_left_leg_buttom, .tea_img";

        function figureBox() {
            var parts = character.querySelectorAll(PARTS);
            var box = null;
            for (var i = 0; i < parts.length; i++) {
                var r = parts[i].getBoundingClientRect();
                if (!r.width && !r.height) continue;
                if (!box) {
                    box = { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
                } else {
                    if (r.top < box.top) box.top = r.top;
                    if (r.bottom > box.bottom) box.bottom = r.bottom;
                    if (r.left < box.left) box.left = r.left;
                    if (r.right > box.right) box.right = r.right;
                }
            }
            return box;
        }

        function applyCharacterClearance() {
            main.style.setProperty("--character-clearance", "0px");
            main.style.setProperty("--character-inset", "0px");
            var content = layout.getBoundingClientRect();
            var figure = figureBox();
            var clearance = 0;
            var inset = 0;
            if (figure && figure.left < content.right - 1 && figure.right > content.left + 1) {
                var needInset = Math.ceil(content.right - figure.left + GAP);
                var remaining = content.width - needInset;
                if (window.innerWidth <= WRAP_MAX_VIEWPORT && remaining >= WRAP_MIN_WIDTH) {
                    inset = needInset;
                } else {
                    var overlap = content.bottom - figure.top;
                    if (overlap > 0) clearance = Math.ceil(overlap + GAP);
                }
            }
            main.style.setProperty("--character-inset", inset + "px");
            main.style.setProperty("--character-clearance", clearance + "px");
        }

        var queued = false;
        function queueClearance() {
            if (queued) return;
            queued = true;
            requestAnimationFrame(function () {
                queued = false;
                try { applyCharacterClearance(); } catch (e) {}
            });
        }

        applyCharacterClearance();
        window.addEventListener("resize", queueClearance);
        window.addEventListener("orientationchange", queueClearance);
        window.addEventListener("load", queueClearance);
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(queueClearance);
        }
        var showAll = document.getElementById("show-all-subjects");
        if (showAll) showAll.addEventListener("click", queueClearance);
        setTimeout(queueClearance, 250);
        setTimeout(queueClearance, 900);
        setTimeout(queueClearance, 2000);
    } catch (e) {}
})();
