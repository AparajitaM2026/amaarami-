import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState } from "@/components/ui/States";
import { ProfileTile } from "@/components/profiles/ProfileTile";
import { AddProfileTile } from "@/components/profiles/AddProfileTile";
import { ProfileFormModal } from "@/components/profiles/ProfileFormModal";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { t } from "@/i18n";

/** /profiles/manage — create, edit and remove the account's profiles. */
export function ProfilesManagePage() {
  const { profiles, maxProfiles, isLoading, activeProfileId } = useActiveProfile();
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);

  const canAdd = profiles.length < maxProfiles;

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16 text-center">
      <h1 className="font-display text-d3 font-semibold text-ink sm:text-d2">
        {t("pages.profiles_manage.title")}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
        {t("pages.profiles_manage.subtitle")}
      </p>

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
              onSelect={() => setEditing(profile)}
              onEdit={() => setEditing(profile)}
            />
          ))}
          {canAdd ? <AddProfileTile onClick={() => setAdding(true)} /> : null}
        </div>
      ) : (
        <div className="mx-auto mt-10 max-w-lg">
          <EmptyState
            title={t("profiles.empty_title")}
            message={t("profiles.empty_message")}
            action={<Button size="sm" onClick={() => setAdding(true)}>{t("profiles.add_profile")}</Button>}
          />
        </div>
      )}

      <ProfileFormModal open={adding} onOpenChange={setAdding} profile={null} />
      <ProfileFormModal
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        profile={editing}
      />
    </div>
  );
}

export default ProfilesManagePage;