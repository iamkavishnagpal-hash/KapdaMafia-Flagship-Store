'use client';
export default function AskBellaButton({ children = 'Ask Bella' }: { children?: React.ReactNode }) {
  return <button type="button" onClick={() => window.dispatchEvent(new Event('km-ask-bella'))}>{children}</button>;
}
