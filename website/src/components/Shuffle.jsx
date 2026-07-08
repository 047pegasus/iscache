import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import './Shuffle.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const Shuffle = ({
  text,
  className = '',
  style = {},
  shuffleDirection = 'right',
  duration = 0.35,
  maxDelay = 0,
  ease = 'power3.out',
  threshold = 0.1,
  rootMargin = '-100px',
  tag = 'p',
  textAlign = 'center',
  onShuffleComplete,
  shuffleTimes = 1,
  animationMode = 'evenodd',
  loop = false,
  loopDelay = 0,
  stagger = 0.03,
  scrambleCharset = '',
  colorFrom,
  colorTo,
  triggerOnce = true,
  respectReducedMotion = true,
  triggerOnHover = true,
}) => {
  const containerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const tlRef = useRef(null);
  const playingRef = useRef(false);
  const wrappersRef = useRef([]);
  const hoverHandlerRef = useRef(null);
  const triggeredRef = useRef(false);

  const scrollTriggerStart = useMemo(() => {
    const startPct = (1 - threshold) * 100;
    const mm = /^(-?\d+(?:\.\d+)?)(px|em|rem|%)?$/.exec(rootMargin || '');
    const mv = mm ? parseFloat(mm[1]) : 0;
    const mu = mm ? mm[2] || 'px' : 'px';
    const sign = mv === 0 ? '' : mv < 0 ? `-=${Math.abs(mv)}${mu}` : `+=${mv}${mu}`;
    return `top ${startPct}%${sign}`;
  }, [threshold, rootMargin]);

  const teardown = useCallback(() => {
    if (tlRef.current) { tlRef.current.kill(); tlRef.current = null; }
    playingRef.current = false;
    wrappersRef.current = [];
    if (containerRef.current) {
      // rebuild DOM from text chars — handled in build()
    }
  }, []);

  const removeHover = useCallback(() => {
    if (hoverHandlerRef.current && containerRef.current) {
      containerRef.current.removeEventListener('mouseenter', hoverHandlerRef.current);
      hoverHandlerRef.current = null;
    }
  }, []);

  const rand = useCallback((set) => set.charAt(Math.floor(Math.random() * set.length)) || '', []);

  const build = useCallback(() => {
    if (!containerRef.current || !text) return;

    // Kill existing animation
    if (tlRef.current) { tlRef.current.kill(); tlRef.current = null; }
    playingRef.current = false;

    const el = containerRef.current;
    const chars = Array.from(text);
    const rolls = Math.max(1, Math.floor(shuffleTimes));
    const isVertical = shuffleDirection === 'up' || shuffleDirection === 'down';

    // Clear container
    el.innerHTML = '';
    wrappersRef.current = [];

    // We need to measure each char, so create a hidden measurement span first
    const measurer = document.createElement('span');
    // Force the element to be measurable by making it visible during measurement
    const prevOpacity = el.style.opacity;
    el.style.opacity = '0';
    // Copy computed styles including font — element must be in DOM for this
    const cs = window.getComputedStyle(el);
    Object.assign(measurer.style, {
      position: 'absolute',
      top: '-9999px',
      left: '-9999px',
      visibility: 'visible',
      whiteSpace: 'pre',
      fontFamily: cs.fontFamily || 'inherit',
      fontSize: cs.fontSize || '16px',
      fontWeight: cs.fontWeight || '400',
      letterSpacing: cs.letterSpacing || 'normal',
      lineHeight: cs.lineHeight || 'normal',
    });
    document.body.appendChild(measurer);

    chars.forEach((ch) => {
      // Measure the char width
      measurer.textContent = ch === ' ' ? '\u00A0' : ch;
      const w = measurer.getBoundingClientRect().width || 10;
      const h = measurer.getBoundingClientRect().height || 20;

      if (ch === ' ' || ch === '\u00A0') {
        // Render space as a plain span
        const sp = document.createElement('span');
        sp.textContent = '\u00A0';
        sp.style.display = 'inline-block';
        el.appendChild(sp);
        return;
      }

      // Outer wrapper — overflow:hidden clips the sliding strip
      const wrap = document.createElement('span');
      Object.assign(wrap.style, {
        display: 'inline-block',
        overflow: 'hidden',
        width: w + 'px',
        height: isVertical ? h + 'px' : 'auto',
        verticalAlign: 'bottom',
        position: 'relative',
      });

      // Inner strip — contains scramble chars + real char
      const inner = document.createElement('span');
      Object.assign(inner.style, {
        display: 'inline-block',
        whiteSpace: isVertical ? 'normal' : 'nowrap',
        willChange: 'transform',
      });

      const makeCharSpan = (c) => {
        const s = document.createElement('span');
        s.textContent = c;
        Object.assign(s.style, {
          display: isVertical ? 'block' : 'inline-block',
          width: w + 'px',
          textAlign: 'center',
        });
        return s;
      };

      if (shuffleDirection === 'right' || shuffleDirection === 'down') {
        // Real char first (will animate into view from left/top)
        inner.appendChild(makeCharSpan(ch));
        for (let k = 0; k < rolls; k++) {
          inner.appendChild(makeCharSpan(scrambleCharset ? rand(scrambleCharset) : ch));
        }
        // Duplicate of real char at end (wrap-around)
        inner.appendChild(makeCharSpan(ch));
      } else {
        // left / up: dummy chars first, then real
        for (let k = 0; k < rolls; k++) {
          inner.appendChild(makeCharSpan(scrambleCharset ? rand(scrambleCharset) : ch));
        }
        inner.appendChild(makeCharSpan(ch));
      }

      const steps = rolls + 1;
      let startX = 0, finalX = 0, startY = 0, finalY = 0;
      if (shuffleDirection === 'right') { startX = -(steps) * w; finalX = 0; }
      else if (shuffleDirection === 'left') { startX = 0; finalX = -(steps) * w; }
      else if (shuffleDirection === 'down') { startY = -(steps) * h; finalY = 0; }
      else if (shuffleDirection === 'up') { startY = 0; finalY = -(steps) * h; }

      if (isVertical) {
        gsap.set(inner, { y: startY, force3D: true });
        inner.setAttribute('data-start-y', String(startY));
        inner.setAttribute('data-final-y', String(finalY));
      } else {
        gsap.set(inner, { x: startX, force3D: true });
        inner.setAttribute('data-start-x', String(startX));
        inner.setAttribute('data-final-x', String(finalX));
      }

      if (colorFrom) inner.style.color = colorFrom;

      wrap.appendChild(inner);
      el.appendChild(wrap);
      wrappersRef.current.push(wrap);
    });

    document.body.removeChild(measurer);
    el.style.opacity = prevOpacity;
  }, [text, shuffleDirection, shuffleTimes, scrambleCharset, colorFrom, rand]);

  const play = useCallback(() => {
    const strips = wrappersRef.current.map(w => w.firstElementChild);
    if (!strips.length) return;
    playingRef.current = true;
    const isVertical = shuffleDirection === 'up' || shuffleDirection === 'down';

    const cleanupToStill = () => {
      wrappersRef.current.forEach(w => {
        const strip = w.firstElementChild;
        if (!strip) return;
        // Keep only the last child (real char)
        const real = strip.lastElementChild;
        if (!real) return;
        strip.replaceChildren(real);
        gsap.set(strip, { x: 0, y: 0 });
        strip.style.willChange = 'auto';
      });
    };

    const armHover = () => {
      if (!triggerOnHover || !containerRef.current) return;
      removeHover();
      const handler = () => {
        if (playingRef.current) return;
        build();
        play();
      };
      hoverHandlerRef.current = handler;
      containerRef.current.addEventListener('mouseenter', handler);
    };

    const tl = gsap.timeline({
      smoothChildTiming: true,
      repeat: loop ? -1 : 0,
      repeatDelay: loop ? loopDelay : 0,
      onRepeat: () => {
        if (isVertical) gsap.set(strips, { y: (i, t) => parseFloat(t.getAttribute('data-start-y') || '0') });
        else gsap.set(strips, { x: (i, t) => parseFloat(t.getAttribute('data-start-x') || '0') });
        onShuffleComplete?.();
      },
      onComplete: () => {
        playingRef.current = false;
        if (!loop) {
          cleanupToStill();
          if (colorTo) gsap.set(strips, { color: colorTo });
          onShuffleComplete?.();
          armHover();
        }
      },
    });

    const addTween = (targets, at) => {
      const vars = { duration, ease, force3D: true, stagger: animationMode === 'evenodd' ? stagger : 0 };
      if (isVertical) vars.y = (i, t) => parseFloat(t.getAttribute('data-final-y') || '0');
      else vars.x = (i, t) => parseFloat(t.getAttribute('data-final-x') || '0');
      tl.to(targets, vars, at);
      if (colorFrom && colorTo) tl.to(targets, { color: colorTo, duration, ease }, at);
    };

    if (animationMode === 'evenodd') {
      const odd = strips.filter((_, i) => i % 2 === 1);
      const even = strips.filter((_, i) => i % 2 === 0);
      const oddTotal = duration + Math.max(0, odd.length - 1) * stagger;
      const evenStart = odd.length ? oddTotal * 0.7 : 0;
      if (odd.length) addTween(odd, 0);
      if (even.length) addTween(even, evenStart);
    } else {
      strips.forEach(strip => {
        const d = Math.random() * maxDelay;
        const vars = { duration, ease, force3D: true };
        if (isVertical) vars.y = parseFloat(strip.getAttribute('data-final-y') || '0');
        else vars.x = parseFloat(strip.getAttribute('data-final-x') || '0');
        tl.to(strip, vars, d);
        if (colorFrom && colorTo) tl.fromTo(strip, { color: colorFrom }, { color: colorTo, duration, ease }, d);
      });
    }

    tlRef.current = tl;
  }, [shuffleDirection, duration, ease, stagger, animationMode, maxDelay, loop, loopDelay,
      colorFrom, colorTo, triggerOnHover, onShuffleComplete, build, removeHover]);

  useGSAP(
    () => {
      if (!containerRef.current || !text) return;

      if (respectReducedMotion && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        if (containerRef.current) containerRef.current.textContent = text;
        setReady(true);
        onShuffleComplete?.();
        return;
      }

      const el = containerRef.current;

      const create = () => {
        if (triggeredRef.current && triggerOnce) return;
        triggeredRef.current = true;
        build();
        play();
        setReady(true);
      };

      // Fire immediately if already visible, otherwise wait for scroll
      const tryCreate = () => {
        if (triggeredRef.current) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          create();
          return;
        }
      };

      // Delay to allow layout to settle
      const initTimer = setTimeout(tryCreate, 30);

      const st = ScrollTrigger.create({
        trigger: el,
        start: scrollTriggerStart,
        once: triggerOnce,
        onEnter: create,
      });

      return () => {
        clearTimeout(initTimer);
        st.kill();
        removeHover();
        teardown();
        setReady(false);
        triggeredRef.current = false;
      };
    },
    {
      dependencies: [
        text, duration, maxDelay, ease, scrollTriggerStart,
        shuffleDirection, shuffleTimes, animationMode, loop, loopDelay,
        stagger, scrambleCharset, colorFrom, colorTo, triggerOnce,
        respectReducedMotion, triggerOnHover, onShuffleComplete,
      ],
      scope: containerRef,
    }
  );

  const commonStyle = useMemo(() => ({ textAlign, ...style }), [textAlign, style]);
  const classes = useMemo(
    () => `shuffle-parent ${ready ? 'is-ready' : ''} ${className}`.trim(),
    [ready, className]
  );

  const Tag = tag || 'p';
  return React.createElement(Tag, { ref: containerRef, className: classes, style: commonStyle }, text);
};

export default Shuffle;
