// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useId, useState } from "react";
import { IconSelector } from "@tabler/icons-react";
import {
  RatingActionEditor,
  getEmptyRatingAction,
} from "./swipe-bindings/swipe-rating-actions-editor";
import {
  TagActionEditor,
  getDefaultLocalTagServiceKey,
} from "./swipe-bindings/swipe-tag-actions-editor";
import type { CSSProperties } from "react";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";
import type { LooseRatingSwipeAction } from "@/stores/review-settings-store";
import type { RatingOperationDraft } from "@/lib/file-rating-operations";
import type {
  QuickRatingAction,
  QuickRatingMenuAction,
  QuickTagAction,
  QuickTagSearchAction,
} from "@/lib/quick-actions";
import {
  Permission,
  isLikeRatingService,
} from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import { useReadOnlyRatingServiceKeys } from "@/stores/ratings-settings-store";
import { useLocalTagServices } from "@/integrations/hydrus-api/queries/services";
import {
  useGetClientOptionsQuery,
  useNamespaceColors,
} from "@/integrations/hydrus-api/queries/options";
import {
  getConfiguredRatingOperation,
  isValidRatingValue,
} from "@/lib/file-rating-operations";
import { getConfiguredTagOperation } from "@/lib/file-tag-operations";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui-primitives/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui-primitives/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui-primitives/popover";
import { Label } from "@/components/ui-primitives/label";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui-primitives/toggle-group";

const NO_USED_SERVICES = new Set<string>();

export function FileTagSearchActionEditor({
  action,
  onChange,
}: {
  action: QuickTagSearchAction;
  onChange: (action: QuickTagSearchAction) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const namespaceColors = useNamespaceColors();
  const namespaces = useGetClientOptionsQuery((response) =>
    Array.from(
      new Set(
        [
          ...Object.keys(response.old_options?.namespace_colours ?? {}),
          ...(response.options?.default_namespace_sorts ?? []).flatMap(
            (sort) => sort.namespaces,
          ),
        ]
          .map((value) => value.trim().toLowerCase())
          .filter((value) => value && value !== "null" && !value.includes(":")),
      ),
    ).sort((a, b) => a.localeCompare(b)),
  );
  const options = namespaces.data ?? [];
  const customNamespace = search.trim().toLowerCase();
  const selectNamespace = (value: string) => {
    onChange({ ...action, namespace: value });
    setOpen(false);
  };
  const namespace = action.namespace ?? "";
  const selectedStyle: CSSProperties | undefined = namespace
    ? {
        "--badge-overlay":
          namespaceColors[namespace] ||
          namespaceColors.null ||
          "var(--foreground)",
      }
    : undefined;
  const error = namespace.includes(":")
    ? "Enter the namespace without a colon."
    : !namespace.trim()
      ? "Choose a namespace."
      : undefined;
  const message =
    error ??
    (namespaces.isError
      ? "Could not load namespaces. You can still enter a custom namespace."
      : undefined);
  return (
    <div className="bg-muted/20 flex min-w-0 flex-col gap-2 rounded-md border p-2">
      <div className="flex flex-col gap-2">
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (nextOpen) setSearch("");
          }}
        >
          <PopoverTrigger
            render={
              <Button
                id={id}
                aria-label="Namespace"
                variant="outline"
                className={cn(
                  "bg-input/30 w-full justify-between font-normal",
                  selectedStyle &&
                    "border-(--badge-overlay)/30 bg-[color-mix(in_srgb,var(--badge-overlay)_20%,transparent)] text-(--badge-overlay) hover:border-(--badge-overlay)/30 hover:bg-[color-mix(in_srgb,var(--badge-overlay)_25%,transparent)] hover:text-(--badge-overlay) aria-expanded:bg-[color-mix(in_srgb,var(--badge-overlay)_25%,transparent)] aria-expanded:text-(--badge-overlay)",
                )}
                style={selectedStyle}
                aria-invalid={Boolean(error)}
                aria-describedby={message ? `${id}-hint` : undefined}
              />
            }
          >
            <span className="truncate">
              {namespace || "Choose a namespace"}
            </span>
            <IconSelector className="size-4 shrink-0" />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-(--anchor-width) max-w-[calc(100dvw-1rem)] p-0"
          >
            <Command shouldFilter={false}>
              <CommandInput
                aria-label="Search namespaces"
                placeholder="Search namespace..."
                value={search}
                onValueChange={setSearch}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              <CommandList>
                <CommandEmpty>
                  {customNamespace.includes(":")
                    ? "Enter the namespace without a colon."
                    : namespaces.isLoading
                      ? "Loading namespaces..."
                      : "No configured namespaces. Enter a custom namespace."}
                </CommandEmpty>
                <CommandGroup>
                  {options
                    .filter((value) => value.includes(customNamespace))
                    .map((value) => (
                      <CommandItem
                        key={value}
                        value={value}
                        data-checked={namespace === value || undefined}
                        onSelect={() => selectNamespace(value)}
                      >
                        <span
                          style={{
                            color:
                              namespaceColors[value] ||
                              namespaceColors.null ||
                              "var(--foreground)",
                          }}
                        >
                          {value}
                        </span>
                      </CommandItem>
                    ))}
                  {customNamespace &&
                    !customNamespace.includes(":") &&
                    !options.includes(customNamespace) && (
                      <CommandItem
                        value={customNamespace}
                        onSelect={() => selectNamespace(customNamespace)}
                      >
                        Use "
                        <span
                          style={{
                            color:
                              namespaceColors[customNamespace] ||
                              namespaceColors.null ||
                              "var(--foreground)",
                          }}
                        >
                          {customNamespace}
                        </span>
                        "
                      </CommandItem>
                    )}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {message && (
          <p
            id={`${id}-hint`}
            className={
              error
                ? "text-destructive text-xs"
                : "text-muted-foreground text-xs"
            }
          >
            {message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label id={`${id}-match`}>Match tags</Label>
        <ToggleGroup
          aria-labelledby={`${id}-match`}
          value={[action.combinator ?? "or"]}
          onValueChange={(values) => {
            const combinator = values[0];
            if (combinator === "and" || combinator === "or")
              onChange({ ...action, combinator });
          }}
          variant="outline"
          size="sm"
          className="w-full"
        >
          <ToggleGroupItem value="or" className="flex-1">
            Any (OR)
          </ToggleGroupItem>
          <ToggleGroupItem value="and" className="flex-1">
            All (AND)
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
}

function toRatingDraft(
  operation: RatingOperationDraft | undefined,
  service: RatingServiceInfo | undefined,
): LooseRatingSwipeAction {
  if (!operation) return {};
  if (operation.type === "adjust")
    return {
      type: "incDecDelta",
      serviceKey: operation.serviceKey,
      delta: operation.delta,
    };
  if (service && isLikeRatingService(service))
    return {
      type: "setLike",
      serviceKey: operation.serviceKey,
      value: typeof operation.value === "boolean" ? operation.value : undefined,
    };
  return {
    type: "setNumerical",
    serviceKey: operation.serviceKey,
    value: typeof operation.value === "number" ? operation.value : undefined,
  };
}

function fromRatingDraft(
  draft: LooseRatingSwipeAction | undefined,
): RatingOperationDraft | undefined {
  switch (draft?.type) {
    case "setLike":
    case "setNumerical":
      return { type: "set", serviceKey: draft.serviceKey, value: draft.value };
    case "incDecDelta":
      return {
        type: "adjust",
        serviceKey: draft.serviceKey,
        delta: draft.delta,
      };
    case undefined:
      return undefined;
    default:
      draft satisfies never;
      throw new Error("Unhandled rating configuration.");
  }
}

function getDefaultRatingOperation(
  serviceKey: string,
  ratingServices: Array<[string, RatingServiceInfo]>,
) {
  const draft = getEmptyRatingAction(serviceKey, ratingServices);
  if (draft.type === "setLike") {
    return fromRatingDraft({ ...draft, value: true });
  }
  if (draft.type === "incDecDelta") {
    return fromRatingDraft({ ...draft, delta: 1 });
  }
  return fromRatingDraft(draft);
}

export function FileRatingActionEditor({
  action,
  onChange,
}: {
  action: QuickRatingAction | QuickRatingMenuAction;
  onChange: (action: QuickRatingAction | QuickRatingMenuAction) => void;
}) {
  const services = useRatingServices();
  const readOnly = useReadOnlyRatingServiceKeys();
  const { hasPermission, isFetched } = usePermissions();
  const canEdit = isFetched && hasPermission(Permission.EDIT_FILE_RATINGS);
  const selectedKey =
    (action.type === "ratingMenu"
      ? action.serviceKey
      : action.operation?.serviceKey) ?? "";
  const defaultServiceKey = services.ratingServices.find(
    ([key]) => !readOnly.has(key),
  )?.[0];
  useEffect(() => {
    if (selectedKey || !canEdit || services.isError || !defaultServiceKey)
      return;
    onChange(
      action.type === "ratingMenu"
        ? { type: "ratingMenu", serviceKey: defaultServiceKey }
        : {
            type: "rating",
            operation: getDefaultRatingOperation(
              defaultServiceKey,
              services.ratingServices,
            ),
          },
    );
  }, [
    action.type,
    canEdit,
    defaultServiceKey,
    onChange,
    selectedKey,
    services.isError,
    services.ratingServices,
  ]);
  const service = services.ratingServicesByKey.get(selectedKey);
  const operation =
    action.type === "rating"
      ? getConfiguredRatingOperation(action.operation)
      : undefined;
  const validationMessage = services.isError
    ? "Could not load rating services."
    : !canEdit
      ? "No permission to edit file ratings."
      : selectedKey && !service
        ? "The selected rating service is unavailable."
        : readOnly.has(selectedKey)
          ? "The selected rating service is read-only."
          : operation
            ? "error" in operation
              ? operation.error
              : operation.type === "set" && operation.value === null
                ? "Choose a rating value."
                : operation.type === "set" &&
                    service &&
                    !isValidRatingValue(service, operation.value)
                  ? "The requested rating is not valid for this service."
                  : undefined
            : !selectedKey
              ? "Choose a rating service."
              : undefined;
  return (
    <RatingActionEditor
      selectedServiceKey={selectedKey}
      allowClear={false}
      allowNoService={false}
      ratingAction={
        action.type === "rating"
          ? toRatingDraft(action.operation, service)
          : undefined
      }
      ratingServices={services.ratingServices}
      readOnlyServiceKeys={readOnly}
      usedServiceKeys={NO_USED_SERVICES}
      disabled={!canEdit}
      validationMessage={validationMessage}
      onServiceChange={(serviceKey) =>
        onChange(
          action.type === "ratingMenu"
            ? { type: "ratingMenu", serviceKey: serviceKey || undefined }
            : {
                type: "rating",
                operation: getDefaultRatingOperation(
                  serviceKey,
                  services.ratingServices,
                ),
              },
        )
      }
      onRatingActionChange={
        action.type === "rating"
          ? (draft) =>
              onChange({
                type: "rating",
                operation:
                  fromRatingDraft(draft) ??
                  (selectedKey
                    ? fromRatingDraft(
                        getEmptyRatingAction(
                          selectedKey,
                          services.ratingServices,
                        ),
                      )
                    : undefined),
              })
          : undefined
      }
    />
  );
}

export function FileTagActionEditor({
  action,
  onChange,
}: {
  action: QuickTagAction;
  onChange: (action: QuickTagAction) => void;
}) {
  const services = useLocalTagServices();
  const { hasPermission, isFetched } = usePermissions();
  const canEdit = isFetched && hasPermission(Permission.EDIT_FILE_TAGS);
  const defaultServiceKey = getDefaultLocalTagServiceKey(
    services.localTagServices,
  );
  useEffect(() => {
    if (
      !canEdit ||
      services.isError ||
      !defaultServiceKey ||
      (action.operation?.type && action.operation.serviceKey)
    )
      return;
    onChange({
      type: "tag",
      operation: {
        ...action.operation,
        type: action.operation?.type ?? "add",
        serviceKey: action.operation?.serviceKey || defaultServiceKey,
      },
    });
  }, [
    action.operation,
    canEdit,
    defaultServiceKey,
    onChange,
    services.isError,
  ]);
  const [storedOperation, setStoredOperation] = useState(action.operation);
  const [draft, setDraft] = useState<
    NonNullable<QuickTagAction["operation"]> & {
      validationMessage?: string;
    }
  >(action.operation ?? {});
  if (storedOperation !== action.operation) {
    setStoredOperation(action.operation);
    setDraft(action.operation ?? {});
  }
  const validate = (candidate: NonNullable<QuickTagAction["operation"]>) => {
    const operation = getConfiguredTagOperation(candidate);
    if ("error" in operation) return operation.error;
    return services.localTagServicesByKey.has(operation.serviceKey)
      ? undefined
      : "The selected local tag domain is unavailable.";
  };
  return (
    <TagActionEditor
      draft={{
        ...draft,
        validationMessage: services.isError
          ? "Could not load local tag domains."
          : !canEdit
            ? "No permission to edit file tags."
            : (draft.validationMessage ?? validate(draft)),
      }}
      localTagServices={services.localTagServices}
      allowNoService={false}
      disabled={!canEdit}
      validateDraft={validate}
      onDraftChange={(nextDraft) => {
        setDraft(nextDraft);
        const operation = {
          type: nextDraft.type,
          serviceKey: nextDraft.serviceKey,
          tag:
            nextDraft.tag === action.operation?.tag &&
            !nextDraft.validationMessage
              ? nextDraft.tag
              : undefined,
        };
        setStoredOperation(operation);
        onChange({
          type: "tag",
          operation,
        });
      }}
      onCommit={(committedDraft) => {
        const error = validate(committedDraft);
        if (error) return error;
        const operation = {
          type: committedDraft.type,
          serviceKey: committedDraft.serviceKey,
          tag: committedDraft.tag,
        };
        setDraft(operation);
        setStoredOperation(operation);
        onChange({
          type: "tag",
          operation,
        });
        return undefined;
      }}
    />
  );
}
