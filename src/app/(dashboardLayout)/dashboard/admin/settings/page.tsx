"use client";
import AppearanceSettings from "./AppearanceSettings";
import SiteSettingsForm from "./SiteSettingsForm";
import VideoHostingSettings from "./VideoHostingSettings";
import { SectionHeader } from "../Components";

export default function SettingsPage() {
  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader
        title='Platform Settings'
        sub='Configure global platform behaviour and integrations'
      />
      <SiteSettingsForm />
      <AppearanceSettings />
      <VideoHostingSettings />
    </div>
  );
}
