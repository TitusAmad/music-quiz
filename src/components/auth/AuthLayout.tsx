import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  subtitle: string;
}

export default function AuthLayout({
  children,
  title,
  subtitle,
}: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-[#0D0D14] text-white flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        {/* Logo */}
        <Link to="/" className="flex items-center justify-center gap-3 mb-10">
          <div className="w-11 h-11 rounded-xl bg-purple-600 flex items-center justify-center shadow-lg shadow-purple-900/30">
            <span className="text-2xl">♫</span>
          </div>

          <span className="text-2xl font-bold tracking-tight">
            Music <span className="text-purple-400">Quiz</span>
          </span>
        </Link>

        {/* Authentication card */}
        <div className="bg-[#171721] border border-white/10 rounded-2xl p-8 shadow-2xl">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight">{title}</h1>

            <p className="text-gray-400 mt-2 text-sm leading-relaxed">
              {subtitle}
            </p>
          </div>

          {children}
        </div>

        <p className="text-center text-gray-600 text-xs mt-8">
          © {new Date().getFullYear()} Music Quiz. All rights reserved.
        </p>
      </div>
    </main>
  );
}
