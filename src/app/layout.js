import "./globals.css";

export const metadata = {
  title: "Sistem Absensi Sekolah",
  description: "Absensi berbasis QR rotating",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
