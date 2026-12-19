// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  IconPlus,
  IconTag,
  IconTagMinus,
  IconTagPlus,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";
import {
  createSecondarySwipeActionId,
  getSecondarySwipeActionsByType,
  getTagSwipeActionIdentity,
  withUpsertedSecondarySwipeAction,
  withoutSecondarySwipeAction,
} from "@/stores/review-settings-store";
import { Permission } from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useLocalTagServices } from "@/integrations/hydrus-api/queries/services";
import { useCleanTagsMutation } from "@/integrations/hydrus-api/queries/tags";
import { TagAutocompleteInput } from "@/components/tag/tag-autocomplete-input";
import { TagBadgeFromString } from "@/components/tag/tag-badge";
import { Button } from "@/components/ui-primitives/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
} from "@/components/ui-primitives/select";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui-primitives/toggle-group";
import { SwipeActionWarning } from "./swipe-action-warning";
import type {
  LooseTagSwipeAction,
  ReviewSwipeBinding,
  TagSwipeActionType,
} from "@/stores/review-settings-store";
import type { LocalTagServiceInfo } from "@/integrations/hydrus-api/models";

type TagActionDraft = LooseTagSwipeAction & {
  validationMessage?: string;
};

function toCommitableTagAction(
  draft: TagActionDraft,
): LooseTagSwipeAction | undefined {
  const tag = draft.tag?.trim();
  if (!draft.type || !draft.serviceKey || !tag) return undefined;

  return {
    type: draft.type,
    serviceKey: draft.serviceKey,
    tag,
  };
}

export function getDefaultLocalTagServiceKey(
  localTagServices: Array<[string, LocalTagServiceInfo]>,
) {
  return (
    localTagServices.find(
      ([, service]) => service.name.trim().toLowerCase() === "my tags",
    )?.[0] ?? localTagServices[0]?.[0]
  );
}

interface TagActionEditorProps {
  draft: TagActionDraft;
  localTagServices: Array<[string, LocalTagServiceInfo]>;
  disabled?: boolean;
  validateDraft: (draft: TagActionDraft) => string | undefined;
  onDraftChange: (draft: TagActionDraft) => void;
  onCommit: (
    draft: TagActionDraft,
  ) => string | undefined | Promise<string | undefined>;
  onRemove?: () => void;
  position?: number;
  autoFocus?: boolean;
  allowNoService?: boolean;
}

export function TagActionEditor({
  draft,
  localTagServices,
  disabled,
  validateDraft,
  onDraftChange,
  onCommit,
  onRemove,
  position,
  autoFocus,
  allowNoService = true,
}: TagActionEditorProps) {
  const errorId = useId();
  const [commitError, setCommitError] = useState<string>();
  const error = draft.validationMessage ?? commitError;
  const label = position ? `Tag action ${position}` : "Tag action";
  const removeLabel = `Remove tag action ${position}: ${draft.tag || "empty tag"}`;
  const cleanTagsMutation = useCleanTagsMutation();
  const selectedTagService = localTagServices.find(
    ([key]) => key === draft.serviceKey,
  )?.[1];
  const selectedTagServiceName = selectedTagService?.name ?? draft.serviceKey;
  const pendingCommit = useRef<symbol | null>(null);
  const callbacks = useRef({ onCommit, onDraftChange });
  useLayoutEffect(() => {
    callbacks.current = { onCommit, onDraftChange };
  });
  useLayoutEffect(() => {
    return () => {
      pendingCommit.current = null;
    };
  }, []);

  const updateDraft = (nextDraft: TagActionDraft) => {
    pendingCommit.current = null;
    setCommitError(undefined);
    onDraftChange({
      ...nextDraft,
      validationMessage: validateDraft(nextDraft),
    });
  };

  const handleCommit = async (rawTag: string) => {
    const trimmed = rawTag.trim();
    updateDraft({ ...draft, tag: trimmed });

    if (!trimmed) {
      setCommitError("Enter a tag.");
      onDraftChange({
        ...draft,
        tag: trimmed,
        validationMessage: "Enter a tag.",
      });
      return;
    }

    const localValidationMessage = validateDraft({ ...draft, tag: trimmed });
    if (localValidationMessage) {
      onDraftChange({
        ...draft,
        tag: trimmed,
        validationMessage: localValidationMessage,
      });
      return;
    }

    // A blur can start validation just before Undo or deletion removes this row.
    const commit = Symbol();
    pendingCommit.current = commit;
    let result: Awaited<ReturnType<typeof cleanTagsMutation.mutateAsync>>;
    try {
      result = await cleanTagsMutation.mutateAsync([trimmed]);
    } catch (cause) {
      if (pendingCommit.current !== commit) return;
      const message =
        cause instanceof Error ? cause.message : "Could not validate tag.";
      toast.error("Could not validate tag", { description: message });
      setCommitError(message);
      callbacks.current.onDraftChange({
        ...draft,
        tag: trimmed,
        validationMessage: message,
      });
      return;
    }
    if (pendingCommit.current !== commit) return;
    const cleanedTag = result.tags[0]?.trim();
    if (!cleanedTag) {
      setCommitError("Enter a valid tag.");
      callbacks.current.onDraftChange({
        ...draft,
        tag: trimmed,
        validationMessage: "Enter a valid tag.",
      });
      return;
    }

    const validationMessage = await callbacks.current.onCommit({
      ...draft,
      tag: cleanedTag,
    });
    if (validationMessage && pendingCommit.current === commit) {
      setCommitError(validationMessage);
      callbacks.current.onDraftChange({
        ...draft,
        tag: cleanedTag,
        validationMessage,
      });
    }
  };

  return (
    <div
      role="group"
      aria-label={label}
      className="bg-muted/20 @container/tag-action grid min-w-0 grid-cols-1 items-center gap-2 rounded-md border p-2 @min-[0px]/swipe:grid-cols-[1fr_auto] @min-[0px]/swipe:border-0 @min-[0px]/swipe:bg-transparent @min-[0px]/swipe:p-0 @3xl/swipe:grid-cols-[11rem_13rem_1fr_auto]"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2 @[18rem]/swipe:flex-nowrap @3xl/swipe:contents">
        <ToggleGroup
          aria-label={`${label} operation`}
          className="@3xl/swipe:*:grow pointer-coarse:*:min-h-11"
          value={draft.type ? [draft.type] : []}
          onValueChange={(values) => {
            const type = values[0] as TagSwipeActionType | undefined;
            if (type) updateDraft({ ...draft, type });
          }}
          variant="outline"
          size="sm"
        >
          <ToggleGroupItem value="add" aria-label="Add tag" disabled={disabled}>
            <IconTagPlus className="size-4 @max-3xl/swipe:hidden" />
            <span>Add</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="remove"
            aria-label="Remove tag"
            disabled={disabled}
          >
            <IconTagMinus className="size-4 @max-3xl/swipe:hidden" />
            <span>Remove</span>
          </ToggleGroupItem>
        </ToggleGroup>

        <Select
          value={draft.serviceKey ?? ""}
          disabled={disabled}
          onValueChange={(key) =>
            updateDraft({ ...draft, serviceKey: key || undefined })
          }
        >
          <SelectTrigger
            aria-label={`${label} domain`}
            aria-invalid={!draft.serviceKey && !!error}
            aria-describedby={!draft.serviceKey && error ? errorId : undefined}
            className="min-h-9 w-full min-w-0 py-1 text-left whitespace-normal data-[size=default]:h-auto @[18rem]/swipe:flex-1 @sm/tag-action:flex-1 pointer-coarse:min-h-11"
          >
            <IconTag className="text-muted-foreground size-4 @max-sm/swipe:hidden" />
            <span className="flex-1 wrap-anywhere">
              {selectedTagService?.name ?? "Select tag domain"}
            </span>
          </SelectTrigger>
          <SelectContent
            align="start"
            className="w-max max-w-(--available-width) min-w-(--anchor-width)"
          >
            {allowNoService && (
              <>
                <SelectItem value="">None</SelectItem>
                <SelectSeparator />
              </>
            )}
            {localTagServices.map(([key, service]) => (
              <SelectItem key={key} value={key}>
                <IconTag className="text-muted-foreground size-4 shrink-0" />
                <span className="min-w-0 flex-1 wrap-anywhere whitespace-normal">
                  {service.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {draft.serviceKey && (
        <div className="col-span-full min-w-0 @3xl/swipe:col-span-1">
          <TagAutocompleteInput
            value={draft.tag ?? ""}
            onChange={(value) => updateDraft({ ...draft, tag: value })}
            onSelect={handleCommit}
            onSubmit={handleCommit}
            onBlur={handleCommit}
            placeholder="Enter tag"
            ariaLabel={
              position
                ? `Tag ${position} on ${selectedTagServiceName}`
                : "Tag action tag"
            }
            errorId={error ? errorId : undefined}
            autoFocus={autoFocus}
            inputClassName="pointer-coarse:min-h-11"
            disabled={disabled || cleanTagsMutation.isPending}
            systemTagSuggestions={[]}
            showFavouriteSuggestions={false}
            submitEmptyOnBlur
            submitEmptyOnEnter
            searchOptions={{
              tag_display_type: "storage",
            }}
          />
        </div>
      )}

      {onRemove && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="hover:text-destructive col-start-2 row-start-1 self-start transition-colors @3xl/swipe:col-start-4 pointer-coarse:size-11"
          aria-label={removeLabel}
          title={removeLabel}
          onClick={onRemove}
        >
          <IconTrash className="size-4" />
        </Button>
      )}
      <span
        id={errorId}
        aria-live="polite"
        className="text-destructive col-span-full text-xs empty:sr-only"
      >
        {error}
      </span>

      {draft.type && draft.serviceKey && draft.tag && !error && (
        <div className="text-muted-foreground order-2 flex min-w-0 basis-full flex-wrap items-center gap-x-1.5 gap-y-1 text-xs @min-[0px]/swipe:sr-only">
          <span className="shrink-0">
            Will {draft.type === "add" ? "add" : "remove"}
          </span>
          <TagBadgeFromString displayTag={draft.tag} size="xs" />
          {draft.serviceKey && (
            <span className="min-w-0 wrap-break-word">
              {draft.type === "add" ? "to" : "from"} {selectedTagServiceName}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface SwipeTagActionsEditorProps {
  binding: ReviewSwipeBinding;
  onBindingChange: (binding: ReviewSwipeBinding) => void;
}

export function useSwipeTagActionsEditor({
  binding,
  onBindingChange,
}: SwipeTagActionsEditorProps) {
  const addRef = useRef<HTMLButtonElement>(null);
  const [addedId, setAddedId] = useState<string>();
  const { localTagServices } = useLocalTagServices();
  const { hasPermission, isFetched: permissionsFetched } = usePermissions();
  const canEditTags =
    permissionsFetched && hasPermission(Permission.EDIT_FILE_TAGS);
  const allLocalTagServiceKeys = useMemo(
    () => new Set(localTagServices.map(([key]) => key)),
    [localTagServices],
  );
  const tagActions = getSecondarySwipeActionsByType(
    binding.secondaryActions,
    "tag",
  );
  const hasLocalTagServices = localTagServices.length > 0;
  const canAddTag = canEditTags && hasLocalTagServices;

  const removeTagAction = (actionId: string) => {
    onBindingChange({
      ...binding,
      secondaryActions: withoutSecondarySwipeAction(
        binding.secondaryActions,
        "tag",
        actionId,
      ),
    });
    addRef.current?.focus();
  };

  const upsertTagAction = (
    tagAction: LooseTagSwipeAction,
    actionId: string,
  ) => {
    onBindingChange({
      ...binding,
      secondaryActions: withUpsertedSecondarySwipeAction(
        binding.secondaryActions,
        {
          id: actionId,
          actionType: "tag",
          ...tagAction,
        },
      ),
    });
  };

  const getTagDraftDuplicateMessage = (
    draft: TagActionDraft,
    actionId: string,
  ) => {
    if (!draft.type || !draft.serviceKey) return undefined;
    const tag = draft.tag?.trim() ?? "";
    if (!tag) return undefined;

    const nextIdentity = getTagSwipeActionIdentity({
      serviceKey: draft.serviceKey,
      tag,
    });
    const isDuplicate = tagActions.some(
      (action) =>
        action.id !== actionId &&
        getTagSwipeActionIdentity(action) === nextIdentity,
    );
    if (isDuplicate) {
      return "This local tag domain already has an action for this tag.";
    }

    return undefined;
  };

  const validateTagDraftForCommit = (
    draft: TagActionDraft,
    actionId: string,
  ) => {
    if (!draft.type) return "Choose add or remove first.";

    const tag = draft.tag?.trim() ?? "";
    if (!tag) return "Enter a tag.";

    if (!draft.serviceKey) {
      return "Choose a local tag domain first.";
    }

    return getTagDraftDuplicateMessage(draft, actionId);
  };

  const commitTagDraft = (draft: TagActionDraft, actionId: string) => {
    const validationMessage = validateTagDraftForCommit(draft, actionId);
    if (validationMessage) {
      return validationMessage;
    }

    const nextAction = toCommitableTagAction(draft);
    if (!nextAction) return "Enter a tag.";

    upsertTagAction(nextAction, actionId);
    return undefined;
  };

  return {
    rows: (
      <>
        {!canEditTags && tagActions.length === 0 ? (
          <span className="text-muted-foreground/50 text-xs">
            No permission to edit file tags
          </span>
        ) : !hasLocalTagServices && tagActions.length === 0 ? (
          <span className="text-muted-foreground/50 text-xs">
            No local tag domains available
          </span>
        ) : null}

        {tagActions.length > 0 && (
          <div className="border-border/60 flex min-w-0 flex-col gap-2 border-t pt-3">
            {tagActions.map((tagAction, index) => {
              const actionId = tagAction.id;
              const isOrphanedTag =
                tagAction.serviceKey &&
                !allLocalTagServiceKeys.has(tagAction.serviceKey);

              if (isOrphanedTag) {
                return (
                  <SwipeActionWarning
                    key={actionId}
                    variant="destructive"
                    title="Tag service does not exist"
                    description={
                      <>
                        Tag service{" "}
                        <span className="break-all">
                          {tagAction.serviceKey}
                        </span>{" "}
                        is no longer available. Clear it and pick a different
                        local tag domain for this swipe action.
                      </>
                    }
                    onClear={() => removeTagAction(actionId)}
                  />
                );
              }

              return (
                <TagActionEditor
                  key={actionId}
                  position={index + 1}
                  autoFocus={addedId === actionId}
                  draft={{
                    ...tagAction,
                    validationMessage: getTagDraftDuplicateMessage(
                      tagAction,
                      actionId,
                    ),
                  }}
                  localTagServices={localTagServices}
                  disabled={!canEditTags}
                  validateDraft={(draft) =>
                    getTagDraftDuplicateMessage(draft, actionId)
                  }
                  onDraftChange={(draft) => {
                    upsertTagAction(
                      {
                        type: draft.type,
                        serviceKey: draft.serviceKey,
                        tag: draft.tag,
                      },
                      actionId,
                    );
                  }}
                  onCommit={(draft) => commitTagDraft(draft, actionId)}
                  onRemove={() => removeTagAction(actionId)}
                />
              );
            })}
          </div>
        )}
      </>
    ),
    addButton: (
      <Button
        ref={addRef}
        variant="outline"
        size="sm"
        className="pointer-coarse:min-h-11"
        onClick={() => {
          const actionId = createSecondarySwipeActionId("tag");
          setAddedId(actionId);
          upsertTagAction(
            {
              type: "add",
              serviceKey: getDefaultLocalTagServiceKey(localTagServices),
            },
            actionId,
          );
        }}
        disabled={!canAddTag}
      >
        <IconPlus className="size-4" />
        Tag action
      </Button>
    ),
  };
}
