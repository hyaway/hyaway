// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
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
  allowNoService = true,
}: TagActionEditorProps) {
  const cleanTagsMutation = useCleanTagsMutation();
  const selectedTagService = localTagServices.find(
    ([key]) => key === draft.serviceKey,
  )?.[1];
  const selectedTagServiceName = selectedTagService?.name ?? draft.serviceKey;

  const updateDraft = (nextDraft: TagActionDraft) => {
    onDraftChange({
      ...nextDraft,
      validationMessage: validateDraft(nextDraft),
    });
  };

  const handleCommit = async (rawTag: string) => {
    const trimmed = rawTag.trim();
    updateDraft({ ...draft, tag: trimmed });

    if (!trimmed) {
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

    let result: Awaited<ReturnType<typeof cleanTagsMutation.mutateAsync>>;
    try {
      result = await cleanTagsMutation.mutateAsync([trimmed]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not validate tag.";
      toast.error("Could not validate tag", { description: message });
      onDraftChange({
        ...draft,
        tag: trimmed,
        validationMessage: message,
      });
      return;
    }
    const cleanedTag = result.tags[0]?.trim();
    if (!cleanedTag) {
      onDraftChange({
        ...draft,
        tag: trimmed,
        validationMessage: "Enter a valid tag.",
      });
      return;
    }

    const validationMessage = await onCommit({ ...draft, tag: cleanedTag });
    if (validationMessage) {
      onDraftChange({ ...draft, tag: cleanedTag, validationMessage });
    }
  };

  return (
    <div className="bg-muted/20 @container/tag-action flex min-w-0 flex-col gap-2 rounded-md border p-2 @min-[0px]/swipe:border-0 @min-[0px]/swipe:bg-transparent @min-[0px]/swipe:p-0 @3xl/swipe:flex-row @3xl/swipe:flex-wrap @3xl/swipe:items-center">
      <div className="flex min-w-0 flex-wrap items-center gap-2 @[18rem]/swipe:flex-nowrap @3xl/swipe:contents">
        <ToggleGroup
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

        <div className="order-last min-w-0 basis-full @[18rem]/swipe:order-0 @[18rem]/swipe:flex-1 @[18rem]/swipe:basis-auto @sm/tag-action:order-0 @sm/tag-action:flex-1 @sm/tag-action:basis-auto @3xl/swipe:w-52 @3xl/swipe:flex-none">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={(props) => (
                <Button
                  {...props}
                  variant="outline"
                  size="sm"
                  className="h-auto min-h-9 w-full min-w-0 justify-start py-1 text-left whitespace-normal"
                  disabled={disabled}
                >
                  <IconTag className="text-muted-foreground size-4 shrink-0" />
                  <span className="wrap-anywhere">
                    {selectedTagService?.name ?? "Select tag domain"}
                  </span>
                </Button>
              )}
            />
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuRadioGroup
                value={draft.serviceKey ?? ""}
                onValueChange={(serviceKey) =>
                  updateDraft({
                    ...draft,
                    ...(serviceKey
                      ? { serviceKey }
                      : { serviceKey: undefined }),
                  })
                }
              >
                {allowNoService && (
                  <>
                    <DropdownMenuRadioItem value="" closeOnClick>
                      None
                    </DropdownMenuRadioItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                {localTagServices.map(([key, service]) => (
                  <DropdownMenuRadioItem key={key} value={key} closeOnClick>
                    <IconTag className="text-muted-foreground size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">
                      {service.name}
                    </span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {onRemove && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto shrink-0 transition-colors @3xl/swipe:order-1"
            aria-label="Remove tag action"
            onClick={onRemove}
          >
            <IconTrash className="size-4" />
          </Button>
        )}
      </div>

      {draft.serviceKey && (
        <div className="min-w-0 @3xl/swipe:flex-1">
          <TagAutocompleteInput
            value={draft.tag ?? ""}
            onChange={(value) => updateDraft({ ...draft, tag: value })}
            onSelect={handleCommit}
            onSubmit={handleCommit}
            onBlur={handleCommit}
            placeholder="Enter tag"
            ariaLabel="Tag action tag"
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

      {draft.validationMessage && (
        <span className="text-destructive order-2 basis-full text-xs">
          {draft.validationMessage}
        </span>
      )}

      {draft.type &&
        draft.serviceKey &&
        draft.tag &&
        !draft.validationMessage && (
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

export function SwipeTagActionsEditor({
  binding,
  onBindingChange,
}: SwipeTagActionsEditorProps) {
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

  return (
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
        <div className="border-border/60 flex min-w-0 basis-full flex-col gap-2 border-t pt-3">
          {tagActions.map((tagAction) => {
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
                      <span className="break-all">{tagAction.serviceKey}</span>{" "}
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

      <Button
        variant="outline"
        size="sm"
        className="order-last"
        onClick={() => {
          const actionId = createSecondarySwipeActionId("tag");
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
    </>
  );
}
