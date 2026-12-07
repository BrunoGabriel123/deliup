export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="conteudo" className="mx-auto grid min-h-screen max-w-md place-items-center px-4 py-10">
      <div className="w-full rounded-[16px] bg-surface p-6 shadow-lift">{children}</div>
    </main>
  );
}
