import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ProfileTile } from "@/components/profiles/ProfileTile";
import { AddProfileTile } from "@/components/profiles/AddProfileTile";
import { ProfileFormModal } from "@/components/profiles/ProfileFormModal";
import { PinPromptModal } from "@/components/profiles/PinPromptModal";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { EmptyState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { t } from "@/i18n";

/** /profiles — "Who's watching?" for the signed-in account. */
export function ProfilesPage({ next = "/" }) {
  const navigate = useNavigate();
  const { profiles, maxProfiles, activeProfileId, setActiveProfile, isLoading, activeProfile } =
    useActiveProfile();
  const [pinProfile, setPinProfile] = useState(null);
  const [adding, setAdding] = useState(false);

  const isKids = Boolean(activeProfile?.is_kids);
  const canAdd = !isKids && profiles.length < maxProfiles;

  function enter(profile) {
    setActiveProfile(profile);
    navigate({ href: next });
  }

  function choose(profile) {
    if (profile.pin_set) {
      setPinProfile(profile);
      return;
    }
    enter(profile);
  }

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16 text-center">
      <h1 className="font-display text-d3 font-semibold text-ink sm:text-d2">
        {t("profiles.who_is_watching")}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{t("profiles.subtitle")}</p>

      {isLoading ? (
        <div className="mt-10 flex flex-wrap justify-center gap-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[112px] w-[112px] rounded-card sm:h-40 sm:w-40" />
          ))}
        </div>
      ) : profiles.length ? (
        <div className="mt-10 flex flex-wrap items-start justify-center gap-6">
          {profiles.map((profile) => (
            <ProfileTile
              key={profile.id}
              profile={profile}
              selected={profile.id === activeProfileId}
              onSelect={choose}
            />
          ))}
          {canAdd ? <AddProfileTile onClick={() => setAdding(true)} /> : null}
        </div>
      ) : (
        <div className="mx-auto mt-10 max-w-lg">
          <EmptyState
            title={t("profiles.empty_title")}
            message={t("profiles.empty_message")}
            action={
              <AddProfileTile onClick={() => setAdding(true)} />
            }
          />
        </div>
      )}

      {profiles.length >= maxProfiles ? (
        <p className="mt-6 text-[13px] text-ink-subtle">
          {t("profiles.limit_reached", { max: maxProfiles })}
        </p>
      ) : null}

      {!isKids ? (
        <div className="mt-10 flex justify-center">
          <Link
            to="/profiles/manage"
            className="inline-flex h-11 items-center rounded-field border border-line px-4 text-sm font-medium text-ink transition-colors duration-150 hover:border-brand"
          >
            {t("profiles.manage")}
          </Link>
        </div>
      ) : null}

      <ProfileFormModal open={adding} onOpenChange={setAdding} profile={null} />

      <PinPromptModal
        profile={pinProfile}
        open={Boolean(pinProfile)}
        onOpenChange={(next) => {
          if (!next) setPinProfile(null);
        }}
        onVerified={enter}
      />
    </div>
  );
}

export default ProfilesPage;