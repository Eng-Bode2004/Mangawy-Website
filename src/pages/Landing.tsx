import { useEffect } from 'react';
import { HeroFilm } from '@/components/landing/HeroFilm';
import { AppCta, ClassSelect, MerchantFlow, Quests, SiteFooter, SiteHeader } from '@/components/landing/Sections';
import { startSmoothScroll, stopSmoothScroll } from '@/lib/smoothScroll';

export default function Landing() {
  useEffect(() => {
    startSmoothScroll();
    return () => stopSmoothScroll();
  }, []);
  return (
    <div className="bg-void">
      <SiteHeader />
      <main>
        <HeroFilm />
        <ClassSelect />
        <Quests />
        <MerchantFlow />
        <AppCta />
      </main>
      <SiteFooter />
    </div>
  );
}
