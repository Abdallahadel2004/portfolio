(() => {
    const root = document.documentElement;
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const themeKey = "abdallah-portfolio-theme";
    const canReveal = !motion.matches && "IntersectionObserver" in window;

    // Lets CSS hide reveal targets only when JS can show them again.
    if (canReveal) root.classList.add("js");

    try {
        const savedTheme = localStorage.getItem(themeKey);
        if (savedTheme === "light" || savedTheme === "dark") root.dataset.theme = savedTheme;
    } catch {
        // The system preference still works when storage is unavailable.
    }

    const revealInViewportInstantly = () => {
        document.querySelectorAll("[data-reveal]:not(.is-visible)").forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
                el.classList.add("is-instant", "is-visible");
            }
        });
    };

    // Ensure targets in view during cross-document View Transitions never start at opacity: 0.
    window.addEventListener("pagereveal", (event) => {
        if (event.viewTransition) revealInViewportInstantly();
    });

    document.addEventListener("DOMContentLoaded", () => {
        /* ---------- Theme toggle ---------- */
        const toggle = document.querySelector("[data-theme-toggle]");
        const currentTheme = () => root.dataset.theme || (preference.matches ? "dark" : "light");

        if (toggle) {
            const updateToggle = () => toggle.setAttribute("aria-pressed", String(currentTheme() === "dark"));

            toggle.addEventListener("click", () => {
                const apply = () => {
                    root.dataset.theme = currentTheme() === "dark" ? "light" : "dark";
                    updateToggle();
                };
                if (document.startViewTransition && !motion.matches) {
                    root.dataset.themeTransition = "";
                    const vt = document.startViewTransition(apply);
                    vt.finished.finally(() => { delete root.dataset.themeTransition; });
                } else {
                    apply();
                }
                try {
                    localStorage.setItem(themeKey, root.dataset.theme);
                } catch {
                    // The active page still uses the selected theme.
                }
            });

            preference.addEventListener("change", updateToggle);
            updateToggle();
            toggle.hidden = false;
        }

        /* ---------- Stagger & grid column indexes ---------- */
        document.querySelectorAll("[data-stagger], .skill-grid, .timeline").forEach((group) => {
            [...group.children].forEach((child, index) => child.style.setProperty("--i", index));
        });

        document.querySelectorAll(".projects-grid").forEach((grid) => {
            let col = 0;
            grid.querySelectorAll(":scope > .project-card").forEach((card) => {
                if (card.classList.contains("project-wide")) {
                    card.style.setProperty("--col", "0");
                    col = 0;
                } else {
                    card.style.setProperty("--col", String(col));
                    col = (col + 1) % 2;
                }
            });
        });

        /* ---------- Sliding nav pill + deterministic scroll-spy ---------- */
        const header = document.querySelector(".site-header");
        const nav = document.querySelector(".primary-nav");
        const navLinks = [...document.querySelectorAll('.primary-nav a[href^="#"]')];
        const sections = navLinks
            .map((link) => {
                const id = link.getAttribute("href").slice(1);
                const section = document.getElementById(id);
                return section ? { id, link, section } : null;
            })
            .filter(Boolean);

        let pill = null;
        let currentActiveLink = null;
        let lockedLink = null;
        let unlockTimer = 0;

        const positionPill = (link, instant = false) => {
            if (!pill || !nav) return;
            if (!link) {
                pill.classList.remove("is-visible");
                return;
            }
            const wasHidden = !pill.classList.contains("is-visible");
            if (instant || wasHidden) pill.classList.add("is-instant");
            nav.style.setProperty("--pill-x", `${link.offsetLeft}px`);
            nav.style.setProperty("--pill-y", `${link.offsetTop}px`);
            nav.style.setProperty("--pill-w", `${link.offsetWidth}px`);
            nav.style.setProperty("--pill-h", `${link.offsetHeight}px`);
            pill.classList.add("is-visible");
            if (instant || wasHidden) {
                requestAnimationFrame(() => pill.classList.remove("is-instant"));
            }
        };

        const setActiveLink = (nextLink, instant = false) => {
            if (nextLink === currentActiveLink && !instant) return;
            currentActiveLink = nextLink;
            navLinks.forEach((link) => link.classList.toggle("is-active", link === nextLink));
            positionPill(nextLink, instant);
        };

        if (nav && sections.length) {
            pill = document.createElement("span");
            pill.className = "nav-pill";
            pill.setAttribute("aria-hidden", "true");
            nav.prepend(pill);
            nav.classList.add("has-pill");

            sections.forEach(({ link, section }) => {
                link.addEventListener("click", () => {
                    lockedLink = link;
                    setActiveLink(link);
                    clearTimeout(unlockTimer);
                    unlockTimer = window.setTimeout(() => {
                        lockedLink = null;
                        updateScrollState();
                    }, motion.matches ? 60 : 850);
                    if (section) {
                        window.addEventListener("scrollend", () => {
                            clearTimeout(unlockTimer);
                            lockedLink = null;
                            updateScrollState();
                        }, { once: true });
                    }
                });
            });

            window.addEventListener("resize", () => positionPill(currentActiveLink, true), { passive: true });
            document.fonts?.ready?.then(() => positionPill(currentActiveLink, true));
        }

        /* ---------- Header state + scroll progress + spy update ---------- */
        let scrollTicking = false;
        const updateScrollState = () => {
            const scrollY = window.scrollY;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            root.style.setProperty("--progress", max > 0 ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : 0);
            header?.classList.toggle("is-scrolled", scrollY > 8);

            if (sections.length && !lockedLink) {
                let chosen = null;
                const nearBottom = scrollY > 40 && window.innerHeight + scrollY >= document.documentElement.scrollHeight - 28;
                if (nearBottom) {
                    chosen = sections[sections.length - 1].link;
                } else {
                    const triggerY = window.innerHeight * 0.36;
                    for (const item of sections) {
                        if (item.section.getBoundingClientRect().top <= triggerY) {
                            chosen = item.link;
                        } else {
                            break;
                        }
                    }
                }
                setActiveLink(chosen);
            }
            scrollTicking = false;
        };

        window.addEventListener("scroll", () => {
            if (!scrollTicking) {
                requestAnimationFrame(updateScrollState);
                scrollTicking = true;
            }
        }, { passive: true });
        updateScrollState();

        /* ---------- Pause offscreen hero animations ---------- */
        let heroVisible = true;
        const heroBanner = document.querySelector(".hero, .case-hero");
        if (heroBanner && "IntersectionObserver" in window) {
            const heroObserver = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    heroVisible = entry.isIntersecting;
                    entry.target.classList.toggle("is-offscreen", !heroVisible);
                });
            }, { threshold: 0 });
            heroObserver.observe(heroBanner);
        }

        /* ---------- Rotating domain words ---------- */
        const rotator = document.querySelector("[data-rotator]");
        if (rotator) {
            const words = [...rotator.children];
            let index = Math.max(0, words.findIndex((w) => w.classList.contains("is-active")));
            let timerId = 0;

            const syncWidth = () => {
                const active = words[index];
                if (active) rotator.style.setProperty("--rotator-w", `${Math.ceil(active.scrollWidth)}px`);
            };

            const resetWord = (word) => {
                if (!word.classList.contains("is-leaving")) return;
                word.classList.add("is-resetting");
                word.classList.remove("is-leaving");
                void word.offsetWidth;
                word.classList.remove("is-resetting");
            };

            words.forEach((word) => {
                word.addEventListener("transitionend", (event) => {
                    if (event.propertyName === "transform" && word.classList.contains("is-leaving")) {
                        resetWord(word);
                    }
                });
            });

            const stepWord = () => {
                if (motion.matches || document.hidden || !heroVisible) return;
                words.forEach((word, i) => {
                    if (i !== index) resetWord(word);
                });
                const leaving = words[index];
                index = (index + 1) % words.length;
                const incoming = words[index];

                leaving.classList.remove("is-active");
                leaving.classList.add("is-leaving");
                incoming.classList.remove("is-leaving");
                incoming.classList.add("is-active");
                syncWidth();
            };

            const startRotator = () => {
                clearInterval(timerId);
                if (!motion.matches && !document.hidden) {
                    timerId = window.setInterval(stepWord, 2800);
                }
            };

            syncWidth();
            document.fonts?.ready?.then(syncWidth);
            window.addEventListener("resize", syncWidth, { passive: true });
            document.addEventListener("visibilitychange", startRotator);
            motion.addEventListener("change", startRotator);
            startRotator();
        }

        /* ---------- Interactive Live API Telemetry Strip ---------- */
        const telemetry = document.querySelector("[data-telemetry]");
        if (telemetry) {
            const endpoints = [
                { method: "POST", route: "/api/v1/sectors/classify", meta: "Qrdan · 14 Disease Classes", href: "#project-qrdan" },
                { method: "POST", route: "/api/v1/rag/query", meta: "DocuMind · Multi-LLM Failover", href: "#project-documind" },
                { method: "POST", route: "/api/v1/auth/verify-otp", meta: "Clinic API · JWT + Google + OTP", href: "#project-clinic" },
                { method: "GET", route: "/api/v1/orders", meta: "Sooq · 22 REST Endpoints", href: "#project-sooq" }
            ];
            const linkEl = telemetry.querySelector("[data-telemetry-link]");
            const methodEl = telemetry.querySelector("[data-telemetry-method]");
            const routeEl = telemetry.querySelector("[data-telemetry-route]");
            const metaEl = telemetry.querySelector("[data-telemetry-meta]");
            const dots = [...telemetry.querySelectorAll("[data-telemetry-step]")];
            let stepIndex = 0;
            let telemetryPaused = false;
            let swapTimer = 0;
            let cycleId = 0;

            const renderEndpoint = (nextIndex, animateSwap = true) => {
                stepIndex = (nextIndex + endpoints.length) % endpoints.length;
                const item = endpoints[stepIndex];
                dots.forEach((btn, idx) => btn.classList.toggle("is-active", idx === stepIndex));

                const commit = () => {
                    if (methodEl) methodEl.textContent = item.method;
                    if (routeEl) routeEl.textContent = item.route;
                    if (metaEl) metaEl.textContent = item.meta;
                    if (linkEl) linkEl.setAttribute("href", item.href);
                    linkEl?.classList.remove("is-updating");
                };

                clearTimeout(swapTimer);
                if (!animateSwap || motion.matches || !linkEl) {
                    commit();
                } else {
                    linkEl.classList.add("is-updating");
                    swapTimer = window.setTimeout(commit, 150);
                }
            };

            const startTelemetry = () => {
                clearInterval(cycleId);
                if (!motion.matches && !document.hidden) {
                    cycleId = window.setInterval(() => {
                        if (!telemetryPaused && heroVisible && !document.hidden) {
                            renderEndpoint(stepIndex + 1, true);
                        }
                    }, 3600);
                }
            };

            dots.forEach((btn) => {
                btn.addEventListener("click", () => {
                    renderEndpoint(Number(btn.dataset.telemetryStep), true);
                    startTelemetry();
                });
            });

            telemetry.addEventListener("pointerenter", () => { telemetryPaused = true; });
            telemetry.addEventListener("pointerleave", () => { telemetryPaused = false; });
            telemetry.addEventListener("focusin", () => { telemetryPaused = true; });
            telemetry.addEventListener("focusout", () => { telemetryPaused = false; });
            document.addEventListener("visibilitychange", startTelemetry);
            motion.addEventListener("change", startTelemetry);
            startTelemetry();
        }

        /* ---------- Scroll reveal ---------- */
        if (canReveal) {
            if (window.location.hash) revealInViewportInstantly();

            const observer = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                });
            }, { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });

            document.querySelectorAll("[data-reveal]:not(.is-visible)").forEach((el) => observer.observe(el));
        }

        if (motion.matches || !finePointer.matches) return;

        /* ---------- Hero spotlight (rAF-throttled) ---------- */
        const hero = document.querySelector(".hero");
        if (hero) {
            let heroRect = null;
            let spotRaf = 0;
            let spotX = 0;
            let spotY = 0;

            hero.addEventListener("pointerenter", () => { heroRect = hero.getBoundingClientRect(); });
            window.addEventListener("scroll", () => { heroRect = null; }, { passive: true });
            hero.addEventListener("pointermove", (event) => {
                spotX = event.clientX;
                spotY = event.clientY;
                if (spotRaf) return;
                spotRaf = requestAnimationFrame(() => {
                    spotRaf = 0;
                    const rect = heroRect || (heroRect = hero.getBoundingClientRect());
                    hero.style.setProperty("--sx", `${(spotX - rect.left).toFixed(1)}px`);
                    hero.style.setProperty("--sy", `${(spotY - rect.top).toFixed(1)}px`);
                });
            });
        }

        /* ---------- Circular avatar: smooth rAF 3D coin-tilt + glare ---------- */
        document.querySelectorAll("[data-tilt]").forEach((stage) => {
            const zone = stage.closest("[data-tilt-zone]") || stage.parentElement || stage;
            let zoneRect = null;
            let targetRx = 0;
            let targetRy = 0;
            let targetGx = 30;
            let targetGy = 20;
            let curRx = 0;
            let curRy = 0;
            let curGx = 30;
            let curGy = 20;
            let tiltRaf = 0;

            const animateTilt = () => {
                curRx += (targetRx - curRx) * 0.15;
                curRy += (targetRy - curRy) * 0.15;
                curGx += (targetGx - curGx) * 0.18;
                curGy += (targetGy - curGy) * 0.18;

                stage.style.setProperty("--rx", `${curRx.toFixed(2)}deg`);
                stage.style.setProperty("--ry", `${curRy.toFixed(2)}deg`);
                stage.style.setProperty("--gx", `${curGx.toFixed(1)}%`);
                stage.style.setProperty("--gy", `${curGy.toFixed(1)}%`);

                const settled = Math.abs(targetRx - curRx) < 0.02 && Math.abs(targetRy - curRy) < 0.02;
                tiltRaf = settled ? 0 : requestAnimationFrame(animateTilt);
            };

            const kickTilt = () => {
                if (!tiltRaf) tiltRaf = requestAnimationFrame(animateTilt);
            };

            zone.addEventListener("pointerenter", () => { zoneRect = zone.getBoundingClientRect(); });
            window.addEventListener("scroll", () => { zoneRect = null; }, { passive: true });

            zone.addEventListener("pointermove", (event) => {
                const rect = zoneRect || (zoneRect = zone.getBoundingClientRect());
                const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
                const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
                targetRy = (x - 0.5) * 18;
                targetRx = (0.5 - y) * 18;
                targetGx = x * 100;
                targetGy = y * 100;
                kickTilt();
            });

            zone.addEventListener("pointerleave", () => {
                targetRx = 0;
                targetRy = 0;
                kickTilt();
            });
        });

        /* ---------- Project card spotlight (rAF-throttled) ---------- */
        document.querySelectorAll(".project-card").forEach((card) => {
            let cardRect = null;
            let cardRaf = 0;
            let px = 0;
            let py = 0;

            card.addEventListener("pointerenter", () => { cardRect = card.getBoundingClientRect(); });
            window.addEventListener("scroll", () => { cardRect = null; }, { passive: true });
            card.addEventListener("pointermove", (event) => {
                px = event.clientX;
                py = event.clientY;
                if (cardRaf) return;
                cardRaf = requestAnimationFrame(() => {
                    cardRaf = 0;
                    const rect = cardRect || (cardRect = card.getBoundingClientRect());
                    card.style.setProperty("--mx", `${(px - rect.left).toFixed(1)}px`);
                    card.style.setProperty("--my", `${(py - rect.top).toFixed(1)}px`);
                });
            });
        });

        /* ---------- Magnetic buttons (untransformed origin + smooth lerp) ---------- */
        document.querySelectorAll("[data-magnetic]").forEach((button) => {
            let targetX = 0;
            let targetY = 0;
            let curX = 0;
            let curY = 0;
            let magRaf = 0;

            const animateMag = () => {
                curX += (targetX - curX) * 0.18;
                curY += (targetY - curY) * 0.18;

                if (Math.abs(targetX - curX) < 0.05 && Math.abs(targetY - curY) < 0.05 && targetX === 0 && targetY === 0) {
                    curX = 0;
                    curY = 0;
                    button.style.removeProperty("--mag-x");
                    button.style.removeProperty("--mag-y");
                    magRaf = 0;
                    return;
                }

                button.style.setProperty("--mag-x", `${curX.toFixed(2)}px`);
                button.style.setProperty("--mag-y", `${curY.toFixed(2)}px`);
                magRaf = requestAnimationFrame(animateMag);
            };

            const kickMag = () => {
                if (!magRaf) magRaf = requestAnimationFrame(animateMag);
            };

            button.addEventListener("pointermove", (event) => {
                const rect = button.getBoundingClientRect();
                const baseCenterX = rect.left + rect.width / 2 - curX;
                const baseCenterY = rect.top + rect.height / 2 - curY;
                const dx = (event.clientX - baseCenterX) * 0.22;
                const dy = (event.clientY - baseCenterY) * 0.28;
                targetX = Math.max(-8, Math.min(8, dx));
                targetY = Math.max(-6, Math.min(6, dy));
                kickMag();
            });

            button.addEventListener("pointerleave", () => {
                targetX = 0;
                targetY = 0;
                kickMag();
            });
        });
    });
})();
