import React from 'react';
import { Header } from './Header';
import { Footer } from './Footer';
import { AiCopilotDrawer } from './AiCopilotDrawer';

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
      <Header />
      <main id="top" className="flex-1">
        {children}
      </main>
      <Footer />
      <AiCopilotDrawer />
    </div>
  );
}
