import dynamic from "next/dynamic";

import PopularCoursesSection from "@/app/(HomePageComponents)/(CourseCarousel)/PopularCoursesSection.tsx";
import HeroSection from "@/app/(HomePageComponents)/(HeroSection)/HeroSection";
import StatsSection from "@/app/(HomePageComponents)/(StatsSection)/StatsSection.tsx";
import { CategoriesSectionAnimated } from "@/app/(HomePageComponents)/CategoriesSectionAnimated";
import { CertificateSectionSimple } from "@/app/(HomePageComponents)/CertificateSectionSimple";
import { InstructorsSectionAdvanced } from "@/app/(HomePageComponents)/InstructorsSectionAdvanced";
import { WhyLearnSectionAnimated } from "@/app/(HomePageComponents)/WhyLearnSectionAnimated";
import BackToTop from "@/components/shared/BackToTop";
import TabletDrawer from "@/components/shared/menu/TabletDrawer";
import GCommunitySection from "../(HomePageComponents)/(CommunitySection)/GCommunitySection.tsx";
import ProcessPerfect from "../(HomePageComponents)/(Process)/Process.tsx";
import TestimonialSlider from "../(HomePageComponents)/(TestimonialSection)/TestimonialSlider";
import { DiscoverBooksSectionCarousel } from "../(HomePageComponents)/DiscoverBooksSectionCarousel.tsx";
import HomepageProductsSection from "../(HomePageComponents)/HomepageProductsSection";
import HomepageGameSection from "../(HomePageComponents)/HomepageGameSection";
import StdTestimonials from "../(HomePageComponents)/StdTestimonials.tsx";

// Turned off: the old right-side mobile menu never opened. The navbar's menu
// button now opens the shared left menu on every page.
// const MobileMenuWrapper = dynamic(() => import("../(HomePageComponents)/MobileMenuWrapper.tsx"));

const ContactSection = dynamic(
  () => import("../(HomePageComponents)/(ContactSection)/ContactSection.tsx"),
);

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <StatsSection />
      <CategoriesSectionAnimated />
      <WhyLearnSectionAnimated />
      <ProcessPerfect />
      <HomepageGameSection />
      <PopularCoursesSection />
      <DiscoverBooksSectionCarousel />
      <HomepageProductsSection />
      <InstructorsSectionAdvanced />
      <StdTestimonials />
      {/* Common Questions (FAQStickyStack) is turned off on the homepage. */}
      <TestimonialSlider />
     
      <CertificateSectionSimple />
      {/* <ContactSection /> */}
      {/* <Newsletter /> */}
      {/* <MobileMenuWrapper /> */}
      <TabletDrawer />
      <BackToTop />
    </>
  );
}
