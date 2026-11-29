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


