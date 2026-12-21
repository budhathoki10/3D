"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { ArrowDown, ArrowRight, RotateCcw } from "lucide-react";
import { ingredientGroups } from "@/data/copy";
import { useReducedMotion } from "@/lib/useReducedMotion";

const ProductStudio = dynamic(() => import("./ProductStudio"), { ssr: false });

export default function Experience() {
  const root = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [rotation, setRotation] = useState(0);
  const reduced = useReducedMotion();
  const onReady = useCallback(() => setReady(true), []);
  const onFail = useCallback(() => setFailed(true), []);

  return (
    <section ref={root} id="film" className="experience" aria-label="Explore Xtreme in 3D">
      <div className="studio" data-ready={ready && !failed}>
        <div className="studio__word" aria-hidden="true">XTREME</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="studio__poster" src="/posters/classic.webp" alt="Xtreme Classic 330 ml can" width="320" height="780" />
        {!failed && <div className="studio__canvas" aria-hidden="true"><ProductStudio section={root} reduced={reduced} open={open} rotation={rotation} onReady={onReady} onFail={onFail} /></div>}
        <span className="studio__caption">CLASSIC / 330 ML</span>
      </div>

      <div className="experience__content">
        <article className="chapter chapter--hero">
          <p className="eyebrow">Xtreme Energy Drink / The original</p>
          <h1>CRACK OPEN<br /><span>THE MOMENT.</span></h1>
          <p className="chapter__body">A little louder. A little bolder.<br />Meet Xtreme Classic. 330 ml of possibility.</p>
          <a className="btn btn--primary" href="#editions">Find your Xtreme <ArrowRight size={18} /></a>
          <a className="studio__scroll" href="#the-can"><ArrowDown size={17} /> Scroll to explore</a>
        </article>

        <article id="the-can" className="chapter chapter--can">
          <p className="eyebrow">01 / Get a closer look</p>
          <h2>ALL ANGLES.<br /><span>ALL XTREME.</span></h2>
          <p className="chapter__body">Cold aluminium. Bold blue. That unmistakable X. Take the can for a turn.</p>
          <label className="rotation-control">Rotate the can <span>{rotation}°</span><input aria-label="Rotate the can" type="range" min="-65" max="65" value={rotation} onChange={(e) => setRotation(Number(e.target.value))} /></label>
          <div className="studio__controls"><button type="button" className="btn btn--primary" onClick={() => setOpen(!open)} aria-pressed={open}>{open ? "Close the tab" : "Crack it open"} <ArrowRight size={18} /></button><button className="studio__reset" type="button" aria-label="Reset can rotation and close tab" onClick={() => { setRotation(0); setOpen(false); }}><RotateCcw size={20} /></button></div>
        </article>

        <article id="ingredients" className="chapter chapter--formula">
          <p className="eyebrow">02 / The Classic formula</p>
          <h2>WHAT&apos;S<br /><span>INSIDE.</span></h2>
          <div className="formula__numbers"><div><strong>105<span>mg</span></strong><p>Caffeine / can</p></div><div><strong>1,000<span>mg</span></strong><p>Taurine / can</p></div></div>
          <div className="formula__details">{ingredientGroups.map((g) => <details key={g.id}><summary>{g.label}<span aria-hidden="true">+</span></summary><p>{g.items}</p></details>)}</div>
          <p className="note">Supplied formula for Classic, per 330 ml can. Other editions may differ.</p>
        </article>
      </div>
      <div className="experience__outro"><p className="eyebrow">One Xtreme. Six identities.</p><p>FIND YOUR<br /><span>WILD SIDE.</span></p><a href="#editions" aria-label="Explore the editions"><ArrowDown size={28} /></a></div>
    </section>
  );
}
