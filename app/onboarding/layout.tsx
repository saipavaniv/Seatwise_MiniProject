import { Logo } from "@/components/layout/logo";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-wash">
      <header className="border-b border-rule bg-paper">
        <div className="mx-auto flex h-14 max-w-4xl items-center px-6"><Logo /></div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-10">{children}</main>
    </div>
  );
}
