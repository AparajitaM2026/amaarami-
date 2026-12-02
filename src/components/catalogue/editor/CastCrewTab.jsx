import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PersonPicker } from "@/components/catalogue/credits/PersonPicker";
import { CreditRow } from "@/components/catalogue/credits/CreditRow";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { setUnsavedGuard, clearUnsavedGuard } from "@/lib/unsavedChanges";
import { CREDIT_ROLE } from "@/domain/enums";
import { t } from "@/i18n";

const ROLE_OPTIONS = CREDIT_ROLE.map((role) => ({
  value: role,
  label: t(`catalogue.credit_role.${role}`),
}));

/** What the list actually saves, so editing a name never marks it dirty. */
const payloadOf = (rows) =>
  JSON.stringify(
    rows.map((row) => ({
      person_id: row.person_id,
      credit_role: row.credit_role,
      character_name: row.character_name ?? "",
    })),
  );

const fromTitle = (title) =>
  (title.credits ?? [])
    .slice()
    .sort((left, right) => (left.sort_order ?? 0) - (right.sort_order ?? 0))
    .map((row, index) => ({
      uid: `saved-${index}-${row.person_id}`,
      person_id: row.person_id,
      credit_role: row.credit_role,
      character_name: row.character_name ?? "",
      name: row.name,
      photo_url: row.photo_url ?? "",
    }));

/** Cast and crew, in display order: search a person, set the role, drag to order. */
export function CastCrewTab({ title, canEdit }) {
  const [credits, setCredits] = useState(() => fromTitle(title));
  const [saved, setSaved] = useState(() => payloadOf(fromTitle(title)));
  const [person, setPerson] = useState(null);
  const [role, setRole] = useState("actor");
  const [character, setCharacter] = useState("");
  const [pendingRemove, setPendingRemove] = useState(null);

  const save = useServiceMutation(catalogueService.setCredits, {
    successMessageKey: "catalogue.credits.saved",
    invalidateKeys: [["catalogue", "title", title.id]],
  });

  const dirty = payloadOf(credits) !== saved;
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  // The title editor asks this before switching tabs.
  useEffect(() => {
    const check = () => dirtyRef.current;
    setUnsavedGuard(check);
    return () => clearUnsavedGuard(check);
  }, []);

  // ...and the browser asks it before a reload or a closed tab.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const rows = fromTitle(title);
    setCredits(rows);
    setSaved(payloadOf(rows));
  }, [title]);

  const add = () => {
    if (!person?.person_id || !role) return;
    setCredits((current) => [
      ...current,
      {
        uid: `new-${Date.now()}-${current.length}`,
        person_id: person.person_id,
        credit_role: role,
        character_name: role === "actor" ? character.trim() : "",
        name: person.name,
        photo_url: person.photo_url ?? "",
      },
    ]);
    setPerson(null);
    setCharacter("");
  };

  const patch = (index, changes) =>
    setCredits((current) =>
      current.map((row, position) => (position === index ? { ...row, ...changes } : row)),
    );

  const onDragEnd = (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    setCredits((current) => {
      const next = [...current];
      const [moved] = next.splice(result.source.index, 1);
      next.splice(result.destination.index, 0, moved);
      return next;
    });
  };

  const submit = () =>
    save.mutate({
      id: title.id,
      credits: credits.map((row) => ({
        person_id: row.person_id,
        credit_role: row.credit_role,
        character_name: row.character_name,
      })),
    });

  return (
    <div className="space-y-4">
      <Card className="rounded-card border-line bg-surface p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="space-y-1">
            <span className="block text-[12px] text-ink-subtle">
              {t("catalogue.credits.person_label")}
            </span>
            <PersonPicker value={person} onSelect={setPerson} disabled={!canEdit} />
          </div>
          <div className="space-y-1">
            <span className="block text-[12px] text-ink-subtle">{t("catalogue.credits.role")}</span>
            <Select value={role} onValueChange={setRole} options={ROLE_OPTIONS} disabled={!canEdit} />
          </div>
          <div className="space-y-1">
            <span className="block text-[12px] text-ink-subtle">
              {t("catalogue.credits.character")}
            </span>
            <Input
              value={character}
              maxLength={120}
              disabled={!canEdit || role !== "actor"}
              placeholder={t("catalogue.credits.character_for_actor")}
              onChange={(event) => setCharacter(event.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button
              onClick={add}
              disabled={!canEdit || !person?.person_id || !role}
              className="w-full lg:w-auto"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("catalogue.credits.add")}
            </Button>
          </div>
        </div>
      </Card>

      {credits.length === 0 ? (
        <p className="rounded-card border border-line px-4 py-6 text-center text-[13px] text-ink-subtle">
          {t("catalogue.credits.none")}
        </p>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="credits">
            {(provided) => (
              <ul
                ref={provided.innerRef}
                {...provided.droppableProps}
                className="divide-y divide-line rounded-card border border-line"
              >
                {credits.map((credit, index) => (
                  <Draggable
                    key={credit.uid}
                    draggableId={credit.uid}
                    index={index}
                    isDragDisabled={!canEdit}
                  >
                    {(drag) => (
                      <li ref={drag.innerRef} {...drag.draggableProps}>
                        <CreditRow
                          credit={credit}
                          canEdit={canEdit}
                          dragHandleProps={drag.dragHandleProps}
                          onChange={(changes) => patch(index, changes)}
                          onRemove={() => setPendingRemove(credit)}
                        />
                      </li>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </ul>
            )}
          </Droppable>
        </DragDropContext>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {dirty ? <Badge variant="warning">{t("catalogue.credits.unsaved")}</Badge> : null}
        <Button loading={save.isPending} disabled={!canEdit || !dirty} onClick={submit}>
          {t("common.save")}
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        onOpenChange={(open) => !open && setPendingRemove(null)}
        title={t("catalogue.credits.remove_title")}
        description={t("catalogue.credits.remove_body", { name: pendingRemove?.name ?? "" })}
        confirmLabel={t("catalogue.credits.remove")}
        onConfirm={() =>
          setCredits((current) => current.filter((row) => row.uid !== pendingRemove?.uid))
        }
      />
    </div>
  );
}

export default CastCrewTab;