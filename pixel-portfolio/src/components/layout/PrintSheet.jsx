import { profile } from '../../data/profile.js';
import { projects } from '../../data/projects.js';
import { modules } from '../../data/skills.js';
import { timeline, education, certifications, achievements } from '../../data/experience.js';

/**
 * Print-only clean résumé. The interactive site is the pitch; when a recruiter
 * hits ⌘P they get a legible one-page document instead of a black screenshot.
 */
export default function PrintSheet() {
  return (
    <div className="print-sheet hidden">
      <header>
        <h1>{profile.displayName}</h1>
        <p className="p-meta">
          {profile.title} · {profile.location} · {profile.phone} · {profile.email} ·{' '}
          <a href={profile.links.github}>github</a> · <a href={profile.links.linkedin}>linkedin</a>
        </p>
      </header>

      <h2>Summary</h2>
      <p>{profile.summary}</p>

      <h2>Experience</h2>
      {timeline.map((t) => (
        <section key={t.id}>
          <h3>
            {t.role} — {t.org} <em>({t.dates}, {t.location})</em>
          </h3>
          <ul>
            {t.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <p className="p-meta">
            <strong>Technologies:</strong> {t.technologies.join(', ')}
          </p>
        </section>
      ))}

      <h2>Selected Projects</h2>
      {projects.map((p) => (
        <section key={p.id}>
          <h3>
            {p.title} <em>({p.year} — {p.category})</em>
          </h3>
          <p>{p.description}</p>
          <ul>
            {p.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <p className="p-meta">
            <strong>Stack:</strong> {p.technologies.join(', ')}
            {p.github ? ` · ${p.github}` : ''}
            {p.demo ? ` · ${p.demo}` : ''}
          </p>
        </section>
      ))}

      <h2>Education</h2>
      {education.map((e) => (
        <section key={e.id}>
          <h3>
            {e.credential} — {e.school} <em>({e.dates})</em>
          </h3>
        </section>
      ))}

      <h2>Technical Skills</h2>
      {modules.map((m) => (
        <p key={m.id} className="p-meta">
          <strong>{m.name}:</strong> {m.skills.map((s) => s.name).join(', ')}
        </p>
      ))}

      <h2>Certifications</h2>
      {certifications.map((c) => (
        <p key={c.id} className="p-meta">
          <strong>{c.name}</strong> — {c.issuer}, {c.date}. {c.lines.join(' ')}
        </p>
      ))}

      <h2>Key Achievements</h2>
      <ul>
        {achievements.map((a) => (
          <li key={a.id}>
            <strong>{a.title}:</strong> {a.detail}
          </li>
        ))}
      </ul>
    </div>
  );
}
