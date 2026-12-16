import { useEffect, useState } from 'react';
import { shellVersion, webVersion } from '../../about';
import { BRAND } from '../../brand';
import { Section } from '../../ui';

// Name, tagline, source link and the two versions: the web content and the installed app shell.
export function About() {
  const [shell, setShell] = useState('...');
  useEffect(() => { void shellVersion().then(setShell); }, []);
  return (
    <Section title="About">
      <p className="line">{BRAND.name}: {BRAND.tagline}</p>
      <p className="line"><a href={BRAND.repo} target="_blank" rel="noreferrer">Source on GitHub</a></p>
      <p className="line">Web content: {webVersion}</p>
      <p className="line">App shell: {shell}</p>
    </Section>
  );
}
