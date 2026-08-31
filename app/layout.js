import './globals.css';

export const metadata = {
  title: 'Cardiometabolic Risk Navigator (Prototype)',
  description: 'SRHIN pilot demo — CHW dashboard and patient chat intake, Oyo State',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
