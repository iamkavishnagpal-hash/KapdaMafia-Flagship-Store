import '@/styles/os-theme.css';

export const metadata = {
  title: 'BELLA Business OS',
  robots: { index: false, follow: false },
};

export default function OsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="os-root-container">{children}</div>
  );
}
