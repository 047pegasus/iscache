import { useRef, useEffect, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

// Manual character splitter (GSAP SplitText is Club GSAP — not in free package)
// Produces identical visual result: each char animates individually with stagger
const SplitText = ({
  text,
  className = '',
  delay = 50,
  duration = 0.6,
  ease = 'power3.out',
  from = { opacity: 0, y: 40 },
  to = { opacity: 1, y: 0 },
  threshold = 0.1,
  rootMargin = '-100px',
  textAlign = 'center',
  tag = 'p',
  onLetterAnimationComplete,
  style = {},
}) => {
  const ref = useRef(null);
  const [fontsLoaded, setFontsLoaded] = useState(false);

  useEffect(() => {
    if (document.fonts.status === 'loaded') setFontsLoaded(true);
    else document.fonts.ready.then(() => setFontsLoaded(true));
  }, []);

  useGSAP(
    () => {
      if (!ref.current || !text || !fontsLoaded) return;
      const el = ref.current;

      // Build char spans manually
      el.innerHTML = '';
      const chars = [];
      Array.from(text).forEach((ch) => {
        if (ch === ' ') {
          const sp = document.createElement('span');
          sp.innerHTML = '&nbsp;';
          sp.style.display = 'inline-block';
          el.appendChild(sp);
          return;
        }
        const span = document.createElement('span');
        span.textContent = ch;
        span.style.display = 'inline-block';
        span.style.willChange = 'transform, opacity';
        el.appendChild(span);
        chars.push(span);
      });

      if (!chars.length) return;

      const startPct = (1 - threshold) * 100;
      const mm = /^(-?\d+(?:\.\d+)?)(px|em|rem|%)?$/.exec(rootMargin || '');
      const mv = mm ? parseFloat(mm[1]) : 0;
      const mu = mm ? mm[2] || 'px' : 'px';
      const sign = mv === 0 ? '' : mv < 0 ? `-=${Math.abs(mv)}${mu}` : `+=${mv}${mu}`;
      const start = `top ${startPct}%${sign}`;

      // Check if already in viewport — if so fire immediately
      const rect = el.getBoundingClientRect();
      const alreadyVisible = rect.top < window.innerHeight && rect.bottom > 0;

      gsap.fromTo(
        chars,
        { ...from },
        {
          ...to,
          duration,
          ease,
          stagger: delay / 1000,
          force3D: true,
          willChange: 'transform, opacity',
          scrollTrigger: alreadyVisible ? undefined : {
            trigger: el,
            start,
            once: true,
            fastScrollEnd: true,
          },
          onComplete: () => {
            onLetterAnimationComplete?.();
          },
        }
      );

      // If already visible, animate after a short delay for visual effect
      if (alreadyVisible) {
        gsap.fromTo(
          chars,
          { ...from },
          {
            ...to,
            duration,
            ease,
            stagger: delay / 1000,
            force3D: true,
            delay: 0.1,
            onComplete: () => { onLetterAnimationComplete?.(); },
          }
        );
      }

      return () => {
        ScrollTrigger.getAll().forEach(st => {
          if (st.trigger === el) st.kill();
        });
      };
    },
    {
      dependencies: [text, delay, duration, ease, JSON.stringify(from), JSON.stringify(to), threshold, rootMargin, fontsLoaded],
      scope: ref,
    }
  );

  const Tag = tag || 'p';
  const combinedStyle = {
    textAlign,
    display: 'block',
    whiteSpace: 'normal',
    wordWrap: 'break-word',
    willChange: 'transform, opacity',
    ...style,
  };

  return (
    <Tag ref={ref} className={`split-parent ${className}`} style={combinedStyle}>
      {text}
    </Tag>
  );
};

export default SplitText;
