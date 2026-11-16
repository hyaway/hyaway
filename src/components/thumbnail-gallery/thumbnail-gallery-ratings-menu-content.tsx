// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconRefresh } from "@tabler/icons-react";
import { useState } from "react";
import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import { useThumbnailRatingActions } from "./thumbnail-action-executor";
import { ThumbnailRatingServiceIcon } from "./thumbnail-rating-action";
import type { ThumbnailItemActionData } from "./thumbnail-action-executor";
import type {
  RatingServiceInfo,
  RatingValue,
} from "@/integrations/hydrus-api/models";
import {
  Permission,
  isLikeRatingService,
  isNumericalRatingService,
} from "@/integrations/hydrus-api/models";
import { useEditableRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import {
  IncDecRatingControl,
  LikeDislikeControl,
  NumericalRatingControl,
} from "@/components/ratings/rating-controls";
import {
  getDislikeColors,
  getLikeColors,
  getNumericalFilledColors,
} from "@/components/ratings/rating-colors";
import {
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui-primitives/context-menu";

const menuButton = (
  <ContextMenuPrimitive.Item
    render={(props, state) => (
      <button {...props} tabIndex={state.highlighted ? 0 : -1} />
    )}
    nativeButton
    closeOnClick={false}
  />
);

export function ThumbnailGalleryRatingsMenuContent({
  item,
  serviceKey,
  direct = false,
}: {
  item: ThumbnailItemActionData;
  serviceKey?: string;
  direct?: boolean;
}) {
  const services = useEditableRatingServices();
  const ratings = item.ratings;
  const { hasPermission, isPending: permissionsPending } = usePermissions();

  if (permissionsPending) {
    return <ContextMenuItem disabled>Loading ratings...</ContextMenuItem>;
  }

  if (!hasPermission(Permission.EDIT_FILE_RATINGS)) {
    return (
      <ContextMenuItem disabled>
        Requires Edit file ratings permission
      </ContextMenuItem>
    );
  }

  if (services.isError) {
    return (
      <ContextMenuItem
        closeOnClick={false}
        onClick={() => {
          void services.refetch();
        }}
      >
        <IconRefresh />
        Could not load ratings. Retry
      </ContextMenuItem>
    );
  }

  if (services.isLoading) {
    return <ContextMenuItem disabled>Loading ratings...</ContextMenuItem>;
  }

  if (ratings === undefined) {
    return (
      <ContextMenuItem disabled>
        Ratings are unavailable for this file
      </ContextMenuItem>
    );
  }

  if (serviceKey !== undefined) {
    if (!serviceKey) {
      return (
        <ContextMenuItem disabled>
          Choose a rating service in settings
        </ContextMenuItem>
      );
    }
    if (services.readOnlyServiceKeys.has(serviceKey)) {
      return (
        <ContextMenuItem disabled>
          The selected rating service is read-only
        </ContextMenuItem>
      );
    }
    const service = services.ratingServices.find(
      ([key]) => key === serviceKey,
    )?.[1];
    if (!service) {
      return (
        <ContextMenuItem disabled>
          The selected rating service is unavailable
        </ContextMenuItem>
      );
    }
    const props = {
      item,
      serviceKey,
      service,
      value: ratings[serviceKey] ?? null,
    };
    return direct ? (
      <ContextMenuGroup aria-label={service.name}>
        <div className="p-2">
          <RatingMenuControls {...props} />
        </div>
      </ContextMenuGroup>
    ) : (
      <RatingServiceSubmenu {...props} label={`Pick ${service.name} rating`} />
    );
  }

  if (services.ratingServices.length === 0) {
    return (
      <ContextMenuItem disabled>No editable rating services</ContextMenuItem>
    );
  }

  return services.ratingServices.map(([key, service]) => (
    <RatingServiceSubmenu
      key={key}
      item={item}
      serviceKey={key}
      service={service}
      label={service.name}
      value={ratings[key] ?? null}
    />
  ));
}

interface RatingServiceMenuProps {
  item: ThumbnailItemActionData;
  serviceKey: string;
  service: RatingServiceInfo;
  value: RatingValue;
}

function RatingServiceSubmenu({
  label,
  ...props
}: RatingServiceMenuProps & { label: string }) {
  const [open, setOpen] = useState(false);
  const { service } = props;

  return (
    <ContextMenuSub open={open} onOpenChange={setOpen} orientation="horizontal">
      <ContextMenuSubTrigger className="min-w-56 gap-3">
        <ThumbnailRatingServiceIcon
          serviceKey={props.serviceKey}
          service={service}
        />
        <span className="max-w-64 truncate">{label}</span>
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="bg-popover/95 supports-backdrop-filter:bg-popover/75 min-w-0 backdrop-blur-sm">
        {open && (
          <ContextMenuGroup aria-label={service.name}>
            <div className="p-2">
              <RatingMenuControls {...props} />
            </div>
          </ContextMenuGroup>
        )}
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}

function RatingMenuControls({
  item,
  serviceKey,
  service,
  value,
}: RatingServiceMenuProps) {
  const fileId = item.file_id;
  const actions = useThumbnailRatingActions(fileId);
  const disabled = actions.isPending(serviceKey);
  const onChange = (rating: RatingValue) =>
    actions.setRating({ type: "set", serviceKey, value: rating }, fileId);

  if (isLikeRatingService(service)) {
    return (
      <LikeDislikeControl
        value={typeof value === "boolean" ? value : null}
        serviceKey={serviceKey}
        starShape={service.star_shape}
        onChange={onChange}
        disabled={disabled}
        likeColors={getLikeColors(service)}
        dislikeColors={getDislikeColors(service)}
        buttonRender={menuButton}
      />
    );
  }

  if (isNumericalRatingService(service)) {
    return (
      <NumericalRatingControl
        value={typeof value === "number" ? value : null}
        minStars={service.min_stars}
        maxStars={service.max_stars}
        serviceKey={serviceKey}
        starShape={service.star_shape}
        onChange={onChange}
        disabled={disabled}
        size="compact"
        filledColors={getNumericalFilledColors(service)}
        buttonRender={menuButton}
      />
    );
  }

  return (
    <IncDecRatingControl
      value={typeof value === "number" ? value : 0}
      onAdjust={(delta) =>
        actions.setRating({ type: "adjust", serviceKey, delta }, fileId)
      }
      disabled={disabled}
      service={service}
      buttonRender={menuButton}
    />
  );
}
