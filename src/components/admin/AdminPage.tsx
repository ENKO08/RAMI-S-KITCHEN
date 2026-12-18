"use client";

import { Store } from "lucide-react";
import logo from "@/assets/logo.png";
import ThemeToggle from "../ThemeToggle";
import AdminArea from "./AdminArea";

export default function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="kente-bar h-1.5" />
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="Rami's" className="h-12 w-auto rounded-lg dark:bg-white dark:px-2 dark:py-0.5" width={logo.width} height={logo.height} />
            <span className="border-l border-stone-300 pl-3 text-xs font-semibold uppercase tracking-wider text-stone-500">Owner Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href="/" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-200/60">
              <Store className="h-4 w-4" />
              <span className="hidden sm:inline">View store</span>
            </a>
          </div>
        </div>
      </header>
      <div className="flex-1">
        <AdminArea />
      </div>
    </div>
  );
}
