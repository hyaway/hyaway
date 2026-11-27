// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useId, useState } from "react";
import {
  Permission,
  isLikeRatingService,
} from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import { useReadOnlyRatingServiceKeys } from "@/stores/ratings-settings-store";
import { useLocalTagServices } from "@/integrations/hydrus-api/queries/services";
import {
  getConfiguredRatingOperation,
  isValidRatingValue,
} from "@/lib/file-rating-operations";
import { getConfiguredTagOperation } from "@/lib/file-tag-operations";
import { NamespaceSelect } from "@/components/tag/namespace-select";
import { SimilarityDistanceSelect } from "@/components/file-actions/similarity-distance-select";
import { Label } from "@/components/ui-primitives/label";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui-primitives/toggle-group";
import { SwitchField } from "./setting-fields";
import {
  RatingActionEditor,
  getEmptyRatingAction,
} from "./swipe-bindings/swipe-rating-actions-editor";
import {
  TagActionEditor,
  getDefaultLocalTagServiceKey,
} from "./swipe-bindings/swipe-tag-actions-editor";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";
import type { LooseRatingSwipeAction } from "@/stores/review-settings-store";
import type { RatingOperationDraft } from "@/lib/file-rating-operations";
import type {
  QuickRatingAction,
  QuickRatingMenuAction,
  QuickSimilaritySearchAction,
  QuickTagAction,
  QuickTagSearchAction,
} from "@/lib/quick-actions";

const NO_USED_SERVICES = new Set<string>();

export function FileSimilarSearchActionEditor({
  action,
  onChange,
}: {
  action: QuickSimilaritySearchAction;
  onChange: (action: QuickSimilaritySearchAction) => void;
}) {
  return (
    <div className="bg-muted/20 flex min-w-0 flex-col gap-3 rounded-md border p-3">
      <SimilarityDistanceSelect
        value={String(action.distance ?? 4)}
        onChange={(distance) =>
          onChange({
            ...action,
            distance: distance === "" ? undefined : Number(distance),
          })
        }
      />
    </div>
  );
}

export function FileTagSearchActionEditor({
  action,
  onChange,
}: {
  action: QuickTagSearchAction;
  onChange: (action: QuickTagSearchAction) => void;
}) {
  const id = useId();
  return (
    <div className="bg-muted/20 flex min-w-0 flex-col gap-3 rounded-md border p-3">
      <NamespaceSelect
        value={action.namespace ?? ""}
        onChange={(namespace) => onChange({ ...action, namespace })}
      />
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
      <SwitchField
        id={`${id}-open-search`}
        label="Open search"
        checked={action.openSearch ?? true}
        onCheckedChange={(openSearch) => onChange({ ...action, openSearch })}
      />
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
