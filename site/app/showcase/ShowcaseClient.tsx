'use client';

import { useState } from 'react';
import { assetUrl } from '../../lib/media/asset-url';
import SiteFooter from '../components/SiteFooter';
import SiteSectionNav from '../components/SiteSectionNav';
import './showcase.css';

const email = 'leonardoravennax@gmail.com';
const inquiry = `mailto:${email}?subject=Leonardo%20Studio%20%E2%80%94%20Author%20Platform%20Inquiry`;

const pillars = [
  { href: '/chronicles', name: 'The Chronicles', description: 'Browse the volumes and open the chapter reader.' },
  { href: '/#atlas/castilian_empire', name: 'Imperial Atlas', description: 'Find the Castilian Empire on the interactive world map.' },
  { href: '/#characters/castilian_empire', name: 'Character Dossiers', description: 'Explore the people of the Castilian Empire and their place in the story.' },
  { href: '/vestigium', name: 'Maison Vestigium', description: 'View the illustrated collection of objects from the world of TFAM.' },
];

const tiers = [
  { name: 'HERALD', price: '490.000đ', description: 'Author & Work Landing Page' },
  { name: 'ANCIENT', price: '1.290.000đ', description: 'Structured Novel Reading Platform' },
  { name: 'IMMORTAL', price: '3.490.000đ', description: 'Complete Worldbuilding, Reader & Lore Archive' },
  { name: 'IMMORTAL BESPOKE', price: 'Từ 14.900.000đ', description: 'Custom-Engineered Flagship Experience' },
];

function ShowcaseContact() {
  const [copyStatus, setCopyStatus] = useState('');

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopyStatus('Email copied.');
    } catch {
      setCopyStatus('Clipboard unavailable. You can select and copy the address above.');
    }
  }

  return (
    <section className="showcase-contact" id="showcase-contact" aria-labelledby="showcase-contact-title">
      <h2 id="showcase-contact-title">Discuss your author platform</h2>
      <div className="showcase-contact-actions">
        <a href={inquiry}>{email}</a>
        <button type="button" onClick={copyEmail}>Copy Email</button>
      </div>
      <p className="showcase-copy-status" role="status">{copyStatus}</p>
    </section>
  );
}

export default function ShowcaseClient() {
  return (
    <div className="studio-showcase">
      <SiteSectionNav />
      <main className="showcase-content">
        <header className="showcase-hero">
          <div>
            <h1>Leonardo Studio</h1>
            <p className="showcase-lead">Custom platforms for authors and the worlds they write.</p>
            <p><em>Through Frost and Myth</em> is our living flagship case study. Follow the paths below to see how its chapters, maps, characters, and artifacts fit together.</p>
            <div className="showcase-hero-actions">
              <a className="showcase-primary" href="#showcase-flagship">Explore the flagship</a>
              <a href="#showcase-contact">Email the studio</a>
            </div>
          </div>
          <div className="showcase-crest">
            <img src={assetUrl('/leonardo-studio-crest.webp')} alt="Leonardo Studio eagle crest" />
          </div>
        </header>

        <section className="showcase-section" id="showcase-flagship" aria-labelledby="showcase-flagship-title">
          <h2 id="showcase-flagship-title">Inside Through Frost and Myth</h2>
          <ul className="showcase-pillars">
            {pillars.map(({ href, name, description }) => (
              <li key={href}>
                <a href={href}>
                  <h3>{name}</h3>
                  <p>{description}</p>
                  <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="showcase-section" aria-labelledby="showcase-services-title">
          <h2 id="showcase-services-title">Service tiers</h2>
          <ul className="showcase-tiers">
            {tiers.map(({ name, price, description }) => (
              <li key={name}>
                <h3>{name}</h3>
                <p className="showcase-price" lang="vi">{price}</p>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <ShowcaseContact />
      </main>
      <SiteFooter />
    </div>
  );
}
