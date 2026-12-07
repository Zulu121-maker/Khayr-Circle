import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const POLICIES = {
  privacy: {
    title: 'Privacy disclosure',
    points: [
      'We keep your name, account email, city, interests and preferred ways of contributing so the circle can work for you.',
      'Your profile is private. It is never shown publicly, and nothing on it labels you as a giver or a receiver.',
      'Clerk securely processes your account email and sign-in sessions. KhayrCircle stores your private profile, account activity and acknowledgement timestamps.',
      'Authorized platform operators and our infrastructure providers can access stored information to operate the service. Privacy does not mean anonymity from the platform.',
      'We do not ask for your address, phone number, income, religion, health or immigration details, and you should not share them here.',
      'We do not sell your information, run advertising, or share it with third parties for marketing.',
      'You can update your details at any time from Profile and settings.',
    ],
  },
  guidelines: {
    title: 'Community guidelines',
    points: [
      'Protect dignity. Never share another member\u2019s identity, circumstances or request outside the platform.',
      'Give quietly. No rankings, public praise-seeking or pressure on anyone to accept or to give.',
      'Be honest. Describe what you can offer and what you need accurately and in good faith.',
      'Respect consent. Ask permission before involving someone in care or sharing information, and respect their right to decline.',
      'Be safe and respectful. No harassment, discrimination, proselytising pressure or solicitation of money.',
      'Keep your word. Follow through on commitments, or let others know early if plans change.',
      'Welcome everyone. KhayrCircle is inspired by Islamic values and open to all people.',
    ],
  },
} as const;

export function PolicyDisclosure({ kind, defaultOpen = false }: { kind: keyof typeof POLICIES; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const policy = POLICIES[kind];
  const id = `policy-${kind}`;
  return (
    <div className={`kc-policy${open ? ' is-open' : ''}`}>
      <button type="button" className="kc-policy-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} data-testid={`button-toggle-${kind}`}>
        <span>{open ? 'Hide' : 'Read'} the {policy.title.toLowerCase()}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <ol className="kc-policy-body" id={id}>
          {policy.points.map((point) => <li key={point}>{point}</li>)}
        </ol>
      )}
    </div>
  );
}
