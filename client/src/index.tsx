import { render, h } from 'preact';
import { DistanceModal } from './islands/DistanceModal';
import { AuthForms } from './islands/AuthForms';
import { BadgeAwardModal } from './islands/BadgeAwardModal';
import { BadgeDisplayIsland } from './islands/BadgeDisplayIsland';
import { DrawerIsland } from './islands/DrawerIsland';
import { EncounterPopupIsland } from './islands/EncounterPopupIsland';
import { EventsIsland } from './islands/EventsIsland';
import { GoalModal } from './islands/GoalModal';
import { MapIsland } from './islands/MapIsland';
import { NextGoalCard } from './islands/NextGoalCard';
import { UpcomingGoalCard } from './islands/UpcomingGoalCard';
import { PartySelector } from './islands/PartySelector';
import { PartyListIsland } from './islands/PartyListIsland';
import { PartyDetailIsland } from './islands/PartyDetailIsland';
import { PartyManageIsland } from './islands/PartyManageIsland';
import { PartyJoinIsland } from './islands/PartyJoinIsland';
import { FriendsListIsland } from './islands/FriendsListIsland';
import { FriendAddIsland } from './islands/FriendAddIsland';
import { FriendProfileIsland } from './islands/FriendProfileIsland';
import { AdminDashboardIsland } from './islands/AdminDashboardIsland';
import { AdminEncountersIsland } from './islands/AdminEncountersIsland';
import { AdminCommunityCampaignsIsland } from './islands/AdminCommunityCampaignsIsland';
import { AdminGoalsListIsland } from './islands/AdminGoalsListIsland';
import { AdminGoalEditIsland } from './islands/AdminGoalEditIsland';
import { AdminGoalAddIsland } from './islands/AdminGoalAddIsland';
import { AdminUsersListIsland } from './islands/AdminUsersListIsland';
import { AdminMetricsIsland } from './islands/AdminMetricsIsland';
import { AdminStorylinesIsland } from './islands/AdminStorylinesIsland';
import { ProfileAccountIsland } from './islands/ProfileAccountIsland';
import { ProfileSettingsIsland } from './islands/ProfileSettingsIsland';
import { ProfileViewIsland } from './islands/ProfileViewIsland';
import { PushNudgeBanner } from './islands/PushNudgeBanner';
import { PushPermissionIsland } from './islands/PushPermissionIsland';
import { PwaInstallBanner } from './islands/PwaInstallBanner';
import { PalantirIsland } from './islands/PalantirIsland';
import { StatsIsland } from './islands/StatsIsland';
import { YearInReviewBannerIsland } from './islands/YearInReviewBannerIsland';
import { YearInReviewIsland } from './islands/YearInReviewIsland';
import * as partyStore from './stores/partyStore';
import { initializeAppStore } from './stores/appStore';
import { loadAssetVersions } from './utils/assetUrl';
import { triggerEncounterRoll } from './utils/encounterTrigger';

// Auto-hydrated islands - these are rendered from data-island attributes
const autoHydratedIslands = {
  AdminDashboardIsland,
  AdminEncountersIsland,
  AdminCommunityCampaignsIsland,
  AdminGoalAddIsland,
  AdminGoalEditIsland,
  AdminGoalsListIsland,
  AdminMetricsIsland,
  AdminStorylinesIsland,
  AdminUsersListIsland,
  AuthForms,
  BadgeAwardModal,
  BadgeDisplayIsland,
  DrawerIsland,
  EventsIsland,
  FriendAddIsland,
  FriendProfileIsland,
  FriendsListIsland,
  MapIsland,
  PalantirIsland,
  ProfileAccountIsland,
  ProfileSettingsIsland,
  ProfileViewIsland,
  PushPermissionIsland,
  PushNudgeBanner,
  PwaInstallBanner,
  StatsIsland,
  YearInReviewBannerIsland,
  YearInReviewIsland,
  PartyDetailIsland,
  PartyListIsland,
  PartyManageIsland,
  PartyJoinIsland,
};

// All islands including those rendered programmatically
const allIslands = {
  AdminDashboardIsland,
  AdminEncountersIsland,
  AdminCommunityCampaignsIsland,
  AdminGoalAddIsland,
  AdminGoalEditIsland,
  AdminGoalsListIsland,
  AdminMetricsIsland,
  AdminStorylinesIsland,
  AdminUsersListIsland,
  AuthForms,
  BadgeAwardModal,
  BadgeDisplayIsland,
  DistanceModal,
  DrawerIsland,
  EncounterPopupIsland,
  EventsIsland,
  FriendAddIsland,
  FriendProfileIsland,
  FriendsListIsland,
  GoalModal,
  MapIsland,
  NextGoalCard,
  ProfileAccountIsland,
  ProfileSettingsIsland,
  ProfileViewIsland,
  PushPermissionIsland,
  PushNudgeBanner,
  PwaInstallBanner,
  PartyDetailIsland,
  PartyJoinIsland,
  PartyListIsland,
  PartyManageIsland,
  PartySelector,
  UpcomingGoalCard,
};

// Type for auto-hydrated island names
type IslandName = keyof typeof autoHydratedIslands;

// Expose Preact and islands to global scope for vanilla JS integration
declare global {
  interface Window {
    preact: {
      render: typeof render;
      h: typeof h;
    };
    preactIslands: typeof allIslands;
    partyStore: typeof partyStore;
  }
}

// @ts-expect-error - Window augmentation type mismatch: TypeScript requires full Preact export but we only expose render/h for vanilla JS bridge
window.preact = { render, h };
window.preactIslands = allIslands;
window.partyStore = partyStore;

/**
 * Discovers and hydrates all Preact islands on the page.
 * Islands are identified by elements with a `data-island` attribute.
 * 
 * Example usage in HTML:
 * <div id="preact-root" data-island="AuthForms"></div>
 */
function hydrateIslands() {
  // Find all elements with data-island attribute
  const islandElements = document.querySelectorAll('[data-island]');

  islandElements.forEach((element) => {
    const islandName = element.getAttribute('data-island') as IslandName;

    if (!islandName) {
      console.warn('Island element found without island name:', element);
      return;
    }

    const IslandComponent = autoHydratedIslands[islandName];

    if (!IslandComponent) {
      console.error(`Island component "${islandName}" not found in registry`);
      return;
    }

    // Render the island component into the target element
    render(h(IslandComponent, null), element);
    element.setAttribute('data-hydrated', 'true');

    console.log(`✅ Hydrated island: ${islandName}`);
  });
}

// Initialize the app store and the runtime image version map in parallel, then
// hydrate islands. The map load is capped at its own timeout, so a slow fetch
// cannot hold hydration past that bound; images fall back to unversioned paths.
async function bootstrap() {
  await Promise.allSettled([initializeAppStore(), loadAssetVersions()]);
  hydrateIslands();
  void triggerEncounterRoll();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
