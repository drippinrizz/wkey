'use client';

import { useState } from 'react';
import Link from 'next/link';
import s from './home.module.css';

const steps = [
  {
    title: 'Make your buddy',
    text: 'Pick a body, colors and an accessory. Give it a name, a personality and a few quirks of its own.',
    file: 'step-make',
    alt: 'Burnt toast on a cutting mat with spare eyes, butter and a tiny paintbrush',
    caption: 'Burnt toast on the workbench',
  },
  {
    title: 'Paste the OBS link',
    text: 'Add the link as a browser source in OBS. Your buddy reads Twitch chat right from the overlay, without a separate Twitch login or download.',
    file: 'step-link',
    alt: 'A chain of paperclips connects the paperclip buddy to a small CRT monitor',
    caption: 'Paperclip makes the connection',
  },
  {
    title: 'Go live',
    text: 'Your buddy wanders around the stream, moves out of the HUD’s way and answers chat in a speech bubble. It remembers the last exchange so the bit can keep going.',
    file: 'step-live',
    alt: 'Gelatinous slime perched on a monitor in a dark bedroom',
    caption: 'Slime takes the late shift',
  },
] as const;

export function SetupBook() {
  const [index, setIndex] = useState(0);
  return (
    <section id="setup" aria-labelledby="setup-title" className={s.setup}>
      <div className={s.spread}>
        <div className={s.setupText}>
          <h2 className={s.headline} id="setup-title">
            Build a <br />
            buddy
          </h2>
          <ol className={s.steps}>
            {steps.map((step, i) => (
              <li key={step.file}>
                <button
                  type="button"
                  aria-expanded={index === i}
                  aria-controls={'setup-step-' + i}
                  onClick={() => setIndex(i)}
                >
                  <span className={s.stepNumber}>{i + 1}</span>
                  <span>{step.title}</span>
                  <span className={s.toggleMark} aria-hidden>
                    {index === i ? '−' : '+'}
                  </span>
                </button>
                <p id={'setup-step-' + i} hidden={index !== i}>
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
          <Link className={s.button} href="/buddy">
            Make your buddy
          </Link>
        </div>
        <figure className={s.print}>
          <div className={s.photoWindow}>
            {steps.map((step, i) => (
              <img
                key={step.file}
                src={'/home/' + step.file + '.webp'}
                width="1536"
                height="1024"
                loading="lazy"
                decoding="async"
                alt={index === i ? step.alt : ''}
                aria-hidden={index !== i}
                data-active={index === i}
              />
            ))}
          </div>
          <figcaption>
            <span>{steps[index].caption}</span>
            <span className={s.counter}>
              {index + 1} / {steps.length}
            </span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
