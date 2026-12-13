import { useEffect, useRef } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { useShopLocale } from "@/lib/shop-locale";
import hardwarePreview from "@/assets/hardware-preview.webp";

const PORTRAIT_SCREEN = "(max-width: 760px) and (orientation: portrait)";
const HERO_FPS = 30;
const HERO_MEDIA = {
  wide: "/media/berk-gapy-demo-wide",
  portrait: "/media/berk-gapy-demo-portrait",
};

const copy = {
  ru: {
    kicker: "BERK GAPY / ARCHITECTURAL DOORS",
    title: "Откройте пространство.",
    description: "Чистые линии. Природные фактуры. Двери как часть вашего интерьера.",
    catalog: "Смотреть каталог",
    consultation: "Получить консультацию",
    scroll: "Прокрутите вниз",
    section: "Коллекции дверей",
    intro: "Найдите дверь, которая подчеркнёт ваш интерьер.",
    wood: "Деревянные двери",
    steel: "Стальные двери",
    hardware: "Фурнитура",
    all: "Смотреть каталог",
    from: "Изображения иллюстративные · детали уточняются",
  },
  tk: {
    kicker: "BERK GAPY / ARCHITECTURAL DOORS",
    title: "Giňişligi açyň.",
    description: "Arassa çyzyklar. Tebigy dokumalar. Içki giňişligiňiziň bir bölegi bolan gapylar.",
    catalog: "Katalogy görmek",
    consultation: "Maslahat almak",
    scroll: "Aşak süýşüriň",
    section: "Gapy kolleksiýalary",
    intro: "Içki bezegiňize laýyk gapyny saýlaň.",
    wood: "Agaç gapylar",
    steel: "Polat gapylar",
    hardware: "Gapy esbaplary",
    all: "Kataloga geç",
    from: "Suratlar görkezme üçin · maglumatlar anyklanýar",
  },
  en: {
    kicker: "BERK GAPY / ARCHITECTURAL DOORS",
    title: "Open your space.",
    description: "Clean lines. Natural textures. Doors that belong in your interior.",
    catalog: "Explore the catalog",
    consultation: "Get advice",
    scroll: "Scroll to explore",
    section: "Door collections",
    intro: "Find the door that complements your space.",
    wood: "Wooden doors",
    steel: "Steel doors",
    hardware: "Door hardware",
    all: "Browse catalog",
    from: "Illustrative images · details subject to confirmation",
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
    const touchPhone = window.matchMedia("(max-width: 900px) and (pointer: coarse)");
    const store = story.closest(".shop");
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    let frameId = 0;
    let lastFrame = -1;

    const ensureVideo = () => {
      const clip = portrait.matches
        ? HERO_MEDIA.portrait + "-scrub.mp4"
        : HERO_MEDIA.wide + ".mp4";
      const src = reduceMotion.matches ? null : clip;
      if (video.getAttribute("src") === src) return;
      story.classList.remove("berk-video-ready");
      lastFrame = -1;
      video.preload = src ? "auto" : "none";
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

      if (reduced || video.seeking || video.readyState < HTMLMediaElement.HAVE_METADATA) return;
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;

      // One seek at a time. After decoding, seeked picks up the latest scroll position.
      const finalFrame = Math.max(0, Math.round(video.duration * HERO_FPS) - 1);
      const frame = Math.round(videoProgress * finalFrame);
      if (frame === lastFrame) return;
      try {
        // Seek inside the frame so rounding at a boundary cannot show its neighbour.
        video.currentTime = frame === 0 ? 0 : (frame + 0.5) / HERO_FPS;
        lastFrame = frame;
      } catch {
        // A new source may still be loading. Its readiness events will retry.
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
      ensureVideo();
      schedule();
    };
    const onVisibilityChange = () => {
      if (!document.hidden) schedule();
    };

    video.addEventListener("loadedmetadata", schedule);
    video.addEventListener("loadeddata", onVideoReady);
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
      video.removeEventListener("loadedmetadata", schedule);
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
            <a href="/doors">{c.all} <ArrowUpRight size={17} aria-hidden="true" /></a>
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
