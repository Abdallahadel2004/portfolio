(() => {
    const dialog = document.querySelector(".lightbox");
    const thumbnails = [...document.querySelectorAll("[data-gallery-image]")];
    if (!dialog?.showModal || thumbnails.length === 0) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const image = dialog.querySelector("img");
    const caption = dialog.querySelector("figcaption");
    let current = 0;
    let opener;
    let switchTimer = 0;

    function applyImage(index) {
        current = (index + thumbnails.length) % thumbnails.length;
        const thumbnail = thumbnails[current];
        image.src = thumbnail.href;
        image.alt = thumbnail.querySelector("img").alt;
        caption.textContent = image.alt + " · " + (current + 1) + " of " + thumbnails.length;
    }

    function showImage(index, direction = 0) {
        clearTimeout(switchTimer);
        image.classList.remove("is-switching-next", "is-switching-prev");

        if (!dialog.open || direction === 0 || motion.matches) {
            applyImage(index);
            return;
        }

        const outClass = direction > 0 ? "is-switching-next" : "is-switching-prev";
        const inClass = direction > 0 ? "is-switching-prev" : "is-switching-next";
        image.classList.add(outClass);

        switchTimer = window.setTimeout(() => {
            image.style.transition = "none";
            image.classList.remove(outClass);
            image.classList.add(inClass);
            applyImage(index);
            void image.offsetWidth;
            image.style.transition = "";
            image.classList.remove(inClass);
        }, 120);
    }

    thumbnails.forEach((thumbnail, index) => {
        thumbnail.addEventListener("click", (event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            opener = thumbnail;
            showImage(index, 0);
            dialog.showModal();
        });
    });

    dialog.querySelector("[data-gallery-close]").addEventListener("click", () => dialog.close());
    dialog.querySelector("[data-gallery-previous]").addEventListener("click", () => showImage(current - 1, -1));
    dialog.querySelector("[data-gallery-next]").addEventListener("click", () => showImage(current + 1, 1));

    dialog.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            const dir = event.key === "ArrowLeft" ? -1 : 1;
            showImage(current + dir, dir);
        }
    });

    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
    });

    dialog.addEventListener("close", () => {
        clearTimeout(switchTimer);
        image.classList.remove("is-switching-next", "is-switching-prev");
        opener?.focus();
    });
})();
