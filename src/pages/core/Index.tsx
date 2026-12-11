import React from 'react';
import HeroSection from '@/components/landing/HeroSection';
import ProductDemo from '@/components/landing/ProductDemo';
import FeatureGrid from '@/components/landing/FeatureGrid';
import WhyDifferent from '@/components/landing/WhyDifferent';

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F0] text-stone-900">
      <main className="flex-grow">
        <HeroSection />
        <ProductDemo />
        <FeatureGrid />
        <WhyDifferent />
      </main>
    </div>
  );
};

export default Index;
