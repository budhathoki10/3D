"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { INGREDIENT_START, INGREDIENT_STEP, scenes } from "@/data/story";
import { brand, filmCopy, ingredientGroups } from "@/data/copy";
import { SEQUENCE, frameUrl, stillFrame } from "@/data/sequence";
import { FramePlayer } from "@/lib/framePlayer";
import { scrollToFilmProgress, startDirector, subscribe } from "@/lib/director";

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One <picture>: the desktop and portrait renders of the same frame. */
function FrameImage({ frame, alt, eager, className }: { frame: number; alt: string; eager?: boolean; className?: string }) {
  return (
    <picture>
      <source media="(max-aspect-ratio: 9/10)" srcSet={frameUrl("mobile", frame)} />
      <img
        className={className}
        src={frameUrl("desktop", frame)}
        alt={alt}
        width={SEQUENCE.width.desktop}
        height={SEQUENCE.height.desktop}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        decoding="async"
      />
    </picture>
  );
}

export default function Film() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const film = root.current;
    const cv = canvas.current;
    if (!film || !cv) return;
    const html = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // the boot script's watchdog may have dropped us to the static layout while JS was slow to arrive
    if (!reduce && html.dataset.watchdog) {
      html.dataset.motion = "full";
      delete html.dataset.watchdog;
    }
    html.dataset.ready = "1";
    if (html.dataset.motion !== "full") return;

    const profile = html.dataset.profile === "mobile" ? "mobile" : "desktop";
    let player: FramePlayer | null = null;
    try {
      player = new FramePlayer(cv, profile);
    } catch {
      html.dataset.motion = "static";
      return;
    }
    player.onFirstFrame = () => film.setAttribute("data-canvas", "on");
    player.onFailure = () => {
      html.dataset.motion = "static";
    };

    const sceneEls = Array.from(film.querySelectorAll<HTMLElement>("[data-scene]"));
    const items = Array.from(film.querySelectorAll<HTMLElement>("[data-ingredient]"));
    const total = scenes.length;

    const unsub = subscribe((p) => {
      player?.setProgress(p);
      sceneEls.forEach((el, i) => {
        const s = scenes[i];
        const enter = i === 0 ? 1 : sstep(s.from, s.from + 0.028, p);
        const exit = i === total - 1 ? 0 : sstep(s.to - 0.028, s.to, p);
        el.style.setProperty("--v", String(Math.max(0, enter * (1 - exit))));
        el.style.setProperty("--r", String((1 - enter) - exit));
        const on = p >= s.from && (p < s.to || i === total - 1);
        if (on) el.setAttribute("data-on", "");
        else el.removeAttribute("data-on");
      });
      items.forEach((el, i) => {
        const k = sstep(INGREDIENT_START + i * INGREDIENT_STEP - 0.006, INGREDIENT_START + i * INGREDIENT_STEP + 0.01, p);
        el.style.setProperty("--k", k.toFixed(3));
      });
      film.style.setProperty("--cue", String(1 - sstep(0.0, 0.035, p)));
    });

    const stopDirector = startDirector(film, document.getElementById("editions"));
    player.snap();
    void player.start();
    const onResize = () => player?.resize();
    window.addEventListener("resize", onResize);
    // "#ingredients" is the formula scene, which is a moment on the timeline rather than a place on the page
    const FORMULA_P = 0.618;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href="#ingredients"]');
      if (!a || e.defaultPrevented) return;
      e.preventDefault();
      scrollToFilmProgress(film, FORMULA_P);
    };
    document.addEventListener("click", onClick);
    if (window.location.hash === "#ingredients") {
      requestAnimationFrame(() => {
        const vh = film.querySelector<HTMLElement>(".film__stage")?.offsetHeight ?? window.innerHeight;
        window.scrollTo({ top: film.offsetTop + (FORMULA_P / 0.85) * (film.offsetHeight - vh), behavior: "auto" });
      });
    }
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      unsub();
      stopDirector();
      player?.destroy();
    };
  }, []);

  return (
    <section ref={root} id="film" className="film" aria-label="Xtreme Classic film: arrival, turn, open, inside the blend, release">
      <div className="film__stage">
        <div className="film__media" aria-hidden="true">
          <div className="film__poster">
            <FrameImage frame={1} alt="" eager />
          </div>
          <canvas ref={canvas} className="film__canvas" />
          <div className="film__vignette" />
        </div>

        {/* 01 Arrival */}
        <article className="scene scene--arrival" data-scene="arrival" aria-labelledby="t-arrival">
          <figure className="scene__still">
            <FrameImage frame={stillFrame.arrival} alt="Xtreme Classic 330 ml can standing on a dark reflective surface." eager />
          </figure>
          <div className="scene__copy">
            <p className="eyebrow">{filmCopy.arrival.eyebrow}</p>
            <h1 id="t-arrival" className="display">{filmCopy.arrival.title}</h1>
            <p className="lede">{filmCopy.arrival.body}</p>
            <div className="actions">
              <a className="btn btn--primary" href="#editions">
                {filmCopy.arrival.primary}
                <ArrowRight aria-hidden="true" size={18} />
              </a>
              <a className="btn btn--ghost" href="#ingredients">{filmCopy.arrival.secondary}</a>
            </div>
          </div>
          <p className="cue" aria-hidden="true"><span className="cue__line" />{filmCopy.arrival.cue}</p>
        </article>

        {/* 02 Rotation */}
        <article className="scene scene--rotation" data-scene="rotation" aria-labelledby="t-rotation">
          <figure className="scene__still">
            <FrameImage frame={stillFrame.rotation} alt="The can lifted and turned three-quarters to the camera." />
          </figure>
          <div className="scene__copy">
            <p className="eyebrow">{filmCopy.rotation.eyebrow}</p>
            <h2 id="t-rotation" className="title">{filmCopy.rotation.title}</h2>
            <p className="lede">{filmCopy.rotation.body}</p>
          </div>
        </article>

        {/* 03 Crack open */}
        <article className="scene scene--crack" data-scene="crack" aria-labelledby="t-crack">
          <figure className="scene__still">
            <FrameImage frame={stillFrame.crack} alt="Close-up of the can lid as the pull tab lifts and the tongue breaks inward." />
          </figure>
          <div className="scene__copy">
            <p className="eyebrow">{filmCopy.crack.eyebrow}</p>
            <h2 id="t-crack" className="title">{filmCopy.crack.title}</h2>
            <p className="lede">{filmCopy.crack.body}</p>
          </div>
        </article>

        {/* 04 Inside the blend */}
        <article id="ingredients" className="scene scene--blend" data-scene="blend" aria-labelledby="t-blend">
          <figure className="scene__still">
            <FrameImage frame={stillFrame.blend} alt="Abstract illustration of ingredient groups drifting in dark liquid: bubbles, crystals, capsules and rings." />
          </figure>
          <div className="scene__copy">
            <p className="eyebrow">{filmCopy.blend.eyebrow}</p>
            <h2 id="t-blend" className="title">{filmCopy.blend.title}</h2>
            <ol className="blend__list" aria-label={`Xtreme Classic ${brand.pack} ingredient groups`}>
              {ingredientGroups.map((g, i) => (
                <li key={g.id} data-ingredient className="blend__item" style={{ "--i": i } as React.CSSProperties}>
                  <span className="blend__label">{g.label}</span>
                  <span className="blend__items">{g.items}</span>
                </li>
              ))}
            </ol>
            <p className="note">{filmCopy.blend.source}</p>
            <p className="note">{filmCopy.blend.note}</p>
          </div>
        </article>

        {/* 05 Energy unleashed */}
        <article className="scene scene--energy" data-scene="energy" aria-labelledby="t-energy">
          <figure className="scene__still">
            <FrameImage frame={stillFrame.energy} alt="Xtreme Classic 330 ml can, front on, lit against a dark blue backdrop." />
          </figure>
          <div className="scene__copy">
            <p className="eyebrow">{filmCopy.energy.eyebrow}</p>
            <h2 id="t-energy" className="title">{filmCopy.energy.title}</h2>
            <p className="lede">{filmCopy.energy.body}</p>
            <div className="actions">
              <a className="btn btn--primary" href="#editions">
                {filmCopy.energy.cta}
                <ArrowRight aria-hidden="true" size={18} />
              </a>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
