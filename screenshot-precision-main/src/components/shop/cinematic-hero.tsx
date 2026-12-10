import { useEffect, useRef } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { useShopLocale } from "@/lib/shop-locale";
import hardwarePreview from "@/assets/hardware-preview.webp";

const PORTRAIT_SCREEN = "(max-width: 760px) and (orientation: portrait)";
const HERO_MEDIA = {
  wide: "/media/berk-gapy-demo-wide",
  portrait: "/media/berk-gapy-demo-portrait",
};

const copy = {
  ru: {
    kicker: "Архитектура начинается с деталей",
    title: "Откройте новое пространство.",
    description: "Современные двери для вашего интерьера.",
    catalog: "Смотреть каталог",
    consultation: "Получить консультацию",
    scroll: "Прокрутите вниз",
    section: "Коллекции дверей",
    intro: "Найдите дверь, которая подчеркнёт ваш интерьер.",
    wood: "Деревянные двери",
    steel: "Стальные двери",
    hardware: "Фурнитура",
    all: "Все товары и фильтры",
    from: "Реальный ассортимент магазина",
  },
  tk: {
    kicker: "Binagärlik jikme-jikliklerden başlanýar",
    title: "Täze giňişligi açyň.",
    description: "Içki giňişligiňiz üçin döwrebap gapylar.",
    catalog: "Katalogy görmek",
    consultation: "Maslahat almak",
    scroll: "Aşak süýşüriň",
    section: "Gapy kolleksiýalary",
    intro: "Içki bezegiňize laýyk gapyny saýlaň.",
    wood: "Agaç gapylar",
    steel: "Polat gapylar",
    hardware: "Gapy esbaplary",
    all: "Ähli harytlar we süzgüçler",
    from: "Dükanyň hakyky harytlary",
  },
  en: {
    kicker: "Architecture begins with details",
    title: "Open a new space.",
    description: "Contemporary doors for your interior.",
    catalog: "Explore the catalog",
    consultation: "Get advice",
    scroll: "Scroll to explore",
    section: "Door collections",
    intro: "Find the door that complements your space.",
    wood: "Wooden doors",
    steel: "Steel doors",
    hardware: "Door hardware",
    all: "All products and filters",
    from: "Browse the actual store range",
  },
} as const;

const categories = [
  { key: "wood", image: "/catalog-doors/egger-oak.webp", label: "wood" },
  { key: "steel", image: "/catalog-doors/steel-single.webp", label: "steel" },
  { key: "hardware", image: hardwarePreview, label: "hardware" },
] as const;

export function CinematicHero() {
  const { locale } = useShopLocale();
  const c = copy[locale] ?? copy.ru;
  const storyRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const story = storyRef.current;
    const video = videoRef.current;
    const stage = story?.querySelector<HTMLElement>(".berk-scroll-stage");
    if (!story || !video || !stage) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const portrait = window.matchMedia(PORTRAIT_SCREEN);
    // iOS and other touch-first phones decode sequential video much more smoothly
    // than repeated random-access seeks while Safari is scrolling.
    const touchPhone = window.matchMedia("(max-width: 900px) and (pointer: coarse)");
    const store = story.closest(".shop");
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    let frameId = 0;
    let lastTarget = -1;
    let mobileStarted = false;
    let mobileBlocked = false;

    const ensureVideo = () => {
      const media = portrait.matches ? HERO_MEDIA.portrait : HERO_MEDIA.wide;
      const src = reduceMotion.matches ? null : media + ".mp4";
      if (video.getAttribute("src") === src) return;
      story.classList.remove("berk-video-ready");
      video.preload = touchPhone.matches ? "metadata" : "auto";
      if (src) video.src = src;
      else video.removeAttribute("src");
      video.load();
    };

    const update = () => {
      frameId = 0;
      const bounds = story.getBoundingClientRect();
      // svh-sized sticky stage stays stable as Safari's URL toolbar moves.
      const room = Math.max(1, story.offsetHeight - stage.offsetHeight);
      const progress = clamp(-bounds.top / room);
      const reduced = reduceMotion.matches;
      const fade = reduced ? 1 : clamp(1 - progress / 0.27);
      const wipe = reduced ? 0 : clamp((progress - 0.80) / 0.20);
      const videoProgress = clamp(progress / 0.80);

      story.style.setProperty("--berk-intro-opacity", String(fade));
      story.style.setProperty("--berk-wipe-y", `${(1 - wipe) * 100}%`);
      story.style.setProperty(
        "--berk-collection-opacity",
        String(clamp((wipe - 0.15) * 1.6)),
      );
      // Avoid re-compositing a full-viewport video layer on touch phones.
      if (!touchPhone.matches) {
        story.style.setProperty("--berk-video-scale", String(1.07 - 0.07 * videoProgress));
      }
      story.style.setProperty("--berk-video-fade", String(clamp(1 - wipe * 1.9)));
      story.style.setProperty("--berk-progress", `${Math.round(videoProgress * 100)}%`);
      store?.classList.toggle(
        "shop--catalog-visible",
        progress > 0.90 || bounds.bottom < 90,
      );

      if (reduced) return;

      if (touchPhone.matches) {
        // Mobile: play the door opening forward once scrolling begins.
        // A single optional rewind at the top replaces 10+ seeks/second.
        if (progress <= 0.01) {
          if (mobileStarted || video.currentTime > 0.05) {
            video.pause();
            mobileStarted = false;
            if (video.readyState >= 1 && video.currentTime > 0.05) {
              try {
                video.currentTime = 0;
              } catch {
                // The static poster remains visible if seeking is restricted.
              }
            }
          }
          return;
        }
        if (progress >= 0.96) {
          if (!video.paused) video.pause();
          // Allow playback to resume if the visitor scrolls back toward the door.
          mobileStarted = false;
          return;
        }
        if (progress > 0.035 && !mobileStarted && !mobileBlocked) {
          mobileStarted = true;
          const playback = video.play();
          if (playback) {
            void playback.catch((error: DOMException) => {
              if (error.name === "AbortError") return;
              mobileBlocked = true;
              mobileStarted = false;
              // iOS Low Power Mode can disallow inline playback: keep poster.
            });
          }
        }
        return;
      }

      // Desktop / fine pointer: maintain reversible scroll-linked scrubbing.
      if (!Number.isFinite(video.duration) || video.duration <= 0 || video.readyState < 2)
        return;
      const target = videoProgress * Math.max(0, video.duration - 0.04);
      if (Math.abs(target - lastTarget) >= 1 / 30 && !video.seeking) {
        try {
          video.currentTime = target;
          lastTarget = target;
        } catch {
          // Preserve the poster and a fully functional catalog.
        }
      }
    };

    const schedule = () => {
      if (!frameId) frameId = window.requestAnimationFrame(update);
    };
    const onVideoReady = () => {
      story.classList.add("berk-video-ready");
      schedule();
    };
    const onVideoError = () => story.classList.remove("berk-video-ready");
    const onModeChange = () => {
      video.pause();
      mobileStarted = false;
      mobileBlocked = false;
      lastTarget = -1;
      ensureVideo();
      schedule();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (touchPhone.matches) {
          video.pause();
          // Resume naturally when Safari returns from a background tab.
          mobileStarted = false;
        }
        return;
      }
      schedule();
    };

    video.addEventListener("loadeddata", onVideoReady);
    video.addEventListener("playing", onVideoReady);
    video.addEventListener("error", onVideoError);
    video.addEventListener("seeked", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    reduceMotion.addEventListener("change", onModeChange);
    touchPhone.addEventListener("change", onModeChange);
    portrait.addEventListener("change", onModeChange);

    ensureVideo();
    if (video.readyState >= 2) onVideoReady();
    schedule();

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      video.pause();
      video.removeEventListener("loadeddata", onVideoReady);
      video.removeEventListener("playing", onVideoReady);
      video.removeEventListener("error", onVideoError);
      video.removeEventListener("seeked", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reduceMotion.removeEventListener("change", onModeChange);
      touchPhone.removeEventListener("change", onModeChange);
      portrait.removeEventListener("change", onModeChange);
      store?.classList.remove("shop--catalog-visible");
    };
  }, []);

  return (
    <>
      <section className="berk-scroll-story" ref={storyRef} aria-label="Berk Gapy">
        <div className="berk-scroll-stage">
          <div className="berk-scene">
            <picture>
              <source media={PORTRAIT_SCREEN} srcSet={HERO_MEDIA.portrait + ".webp"} />
              <img className="berk-scene-poster" src={HERO_MEDIA.wide + ".webp"} alt="" fetchPriority="high" />
            </picture>
            <video
              className="berk-scene-video"
              ref={videoRef}
              preload="none"
              muted
              playsInline
              aria-hidden="true"
            />
          </div>
          <div className="berk-scene-shade" aria-hidden="true" />
          <div className="berk-scene-copy">
            <span className="berk-scene-eyebrow">{c.kicker}</span>
            <h1>{c.title}</h1>
            <p>{c.description}</p>
            <div className="berk-scene-actions">
              <a className="berk-action berk-action-primary" href="#berk-collections">
                {c.catalog} <ArrowUpRight size={17} aria-hidden="true" />
              </a>
              <a className="berk-action berk-action-outline" href="tel:+99365597932">
                {c.consultation}
              </a>
            </div>
          </div>
          <div className="berk-scroll-cue" aria-hidden="true">
            <ArrowDown size={17} /> <span>{c.scroll}</span>
            <span className="berk-scroll-meter"><span /></span>
          </div>
          <div className="berk-scene-wipe" aria-hidden="true">
            <div>
              <span>BERK GAPY</span>
              <strong>{c.section}</strong>
            </div>
          </div>
        </div>
      </section>
      <section className="berk-collections" id="berk-collections" aria-labelledby="berk-collections-title">
        <div className="shop-wrap">
          <div className="berk-collections-header">
            <div>
              <span className="berk-section-kicker">BERK GAPY / COLLECTIONS</span>
              <h2 id="berk-collections-title">{c.section}</h2>
              <p>{c.intro}</p>
            </div>
            <a href="#berk-full-catalog">{c.all} <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
          <div className="berk-category-grid">
            {categories.map((category) => (
              <a
                key={category.key}
                className="berk-category-card"
                href={`/doors?category=${category.key}#door-search`}
              >
                <span className="berk-category-media">
                  <img src={category.image} alt="" loading="lazy" width={520} height={600} />
                </span>
                <span>{c[category.label]} <ArrowUpRight size={20} aria-hidden="true" /></span>
              </a>
            ))}
          </div>
          <p className="berk-collections-note">{c.from}</p>
        </div>
      </section>
    </>
  );
}
