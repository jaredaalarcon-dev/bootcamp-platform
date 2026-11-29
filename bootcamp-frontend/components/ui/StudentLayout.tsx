// src/components/ui/StudentLayout.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { TermsGate } from "@/components/legal/TermsGate";
import { useEstadoAcceso } from "@/hooks/useAccessApi";
import { AvisoAccesoPendiente } from "@/components/course/AccesoBloqueado";
import { NotificationBell } from "@/components/notifications/NotificationBell";

const NAV = [
  {
    href: "/dashboard",
    label: "Inicio",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: "/my-courses",
    label: "Mis cursos",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
  {
    href: "/courses",
    label: "Explorar",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
    ),
  },
  {
    href: "/my-progress",
    label: "Mi progreso",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    href: "/certificates",
    label: "Certificados",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
      </svg>
    ),
  },
  {
    href: "/notifications",
    label: "Notificaciones",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
    ),
  },
  {
    href: "/profile",
    label: "Mi perfil",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
      </svg>
    ),
  },
  {
    href: "/blog",
    label: "Blog",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
      </svg>
    ),
  },
];

interface Props { children: React.ReactNode; topbar?: React.ReactNode; }

export function StudentLayout({ children, topbar }: Props) {
  const pathname = usePathname();
  const router   = useRouter();
  const { getUser, logout } = useAuth();
  // El usuario vive en localStorage: se lee después de montar para que
  // el HTML del servidor y el del navegador coincidan.
  const [user, setUser] = useState<ReturnType<typeof getUser>>(null);
  useEffect(() => { setUser(getUser()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const estadoAcceso = useEstadoAcceso();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => { logout(); router.push("/login"); };

  // Activo en la ruta exacta y en sus subpáginas (ej. /certificates/123)
  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));

  const sidebar = (
    <aside className="flex flex-col h-full bg-[#111827] border-r border-[rgba(0,192,231,0.12)]">
      {/* Logo */}
      <div className="px-5 pt-6 pb-4">
        <BrandLogo width={196} />
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {NAV.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                active
                  ? "bg-[rgba(0,192,231,0.15)] text-[#00C0E7] border-l-4 border-[#00C0E7] pl-2"
                  : "text-gray-400 hover:bg-[rgba(255,255,255,0.05)] hover:text-white"
              }`}
            >
              <span className={active ? "text-[#00C0E7]" : "text-gray-500"}>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* User card */}
      <div className="p-4 border-t border-[rgba(0,192,231,0.12)]">
        <Link href="/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 mb-3 rounded-lg -m-1 p-1 hover:bg-[rgba(255,255,255,0.05)] transition-colors" title="Mi perfil">
          <div className="w-9 h-9 rounded-full bg-[#00C0E7] flex items-center justify-center shrink-0">
            <span className="font-brand text-[#0d0d0d] text-sm">
              {user?.email?.[0]?.toUpperCase() ?? "U"}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-semibold truncate">
              {user?.firstName ?? user?.email?.split("@")[0] ?? "Usuario"}
            </p>
            <p className="text-gray-500 text-xs">Estudiante · Ver perfil</p>
          </div>
        </Link>
        <button
          onClick={handleLogout}
          className="w-full text-xs text-gray-500 hover:text-[#E31E24] transition-colors py-1 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Cerrar sesión
        </button>
      </div>
    </aside>
  );

  return (
    <div className="zona-app flex h-screen bg-[#0d0d0d] overflow-hidden">
      <TermsGate />
      {/* Sidebar desktop */}
      <div className="hidden lg:flex lg:w-60 lg:flex-col lg:shrink-0">
        {sidebar}
      </div>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-60 flex-col z-50">
            {sidebar}
          </div>
        </div>
      )}

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="bg-[#111827] border-b border-[rgba(0,192,231,0.12)] px-4 py-3 flex items-center gap-3 shrink-0">
          {/* Hamburger (mobile) */}
          <button
            className="lg:hidden text-gray-400 hover:text-white mr-1"
            onClick={() => setMobileOpen(true)}
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Custom topbar content (search, etc.) */}
          {topbar}

          {/* Spacer */}
          <div className="flex-1" />

          {/* Avisos */}
          <NotificationBell />

          {/* Modo claro / oscuro */}
          <ThemeToggle />

          {/* Avatar: lleva a «Mi perfil» */}
          <Link
            href="/profile"
            aria-label="Ir a Mi perfil"
            title="Mi perfil"
            className="w-8 h-8 rounded-full bg-[#00C0E7] flex items-center justify-center ring-offset-2 ring-offset-[#111827] hover:ring-2 hover:ring-[#00C0E7] focus-visible:ring-2 focus-visible:ring-[#00C0E7] transition"
          >
            <span className="font-brand text-[#0d0d0d] text-sm font-bold">
              {user?.email?.[0]?.toUpperCase() ?? "U"}
            </span>
          </Link>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          {estadoAcceso && <AvisoAccesoPendiente estado={estadoAcceso} />}
          {children}
        </main>
      </div>
    </div>
  );
}
