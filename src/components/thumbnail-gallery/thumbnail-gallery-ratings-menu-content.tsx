// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconRefresh } from "@tabler/icons-react";
import { useState } from "react";
import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import { ThumbnailActionActivationProvider } from "./thumbnail-item-actions-provider";
import { useThumbnailRatingActions } from "./thumbnail-item-actions-context";
import type { ThumbnailItemActionData } from "./use-thumbnail-item-actions";
import type {
  RatingServiceInfo,
  RatingValue,
} from "@/integrations/hydrus-api/models";
import {
  Permission,
  isLikeRatingService,
  isNumericalRatingService,
} from "@/integrations/hydrus-api/models";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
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
    render={<button />}
    nativeButton
    closeOnClick={false}
  />
);

export function ThumbnailGalleryRatingsMenuContent({
  fileId,
}: {
  fileId: number;
}) {
  const services = useEditableRatingServices();
  const metadata = useGetSingleFileMetadata(fileId);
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

  if (services.isError || metadata.isError) {
    return (
      <ContextMenuItem
        closeOnClick={false}
        onClick={() => {
          if (services.isError) void services.refetch();
          if (metadata.isError) void metadata.refetch();
        }}
      >
        <IconRefresh />
        Could not load ratings. Retry
      </ContextMenuItem>
    );
  }

  if (services.isLoading || !metadata.data) {
    return <ContextMenuItem disabled>Loading ratings...</ContextMenuItem>;
  }

  if (services.ratingServices.length === 0) {
    return (
      <ContextMenuItem disabled>No editable rating services</ContextMenuItem>
    );
  }

  return services.ratingServices.map(([serviceKey, service]) => (
    <RatingServiceSubmenu
      key={serviceKey}
      item={metadata.data}
      serviceKey={serviceKey}
      service={service}
      value={metadata.data.ratings?.[serviceKey] ?? null}
    />
  ));
}

interface RatingServiceMenuProps {
  item: ThumbnailItemActionData;
  serviceKey: string;
  service: RatingServiceInfo;
  value: RatingValue;
}

function RatingServiceSubmenu(props: RatingServiceMenuProps) {
  const [open, setOpen] = useState(false);
  const { service } = props;

  return (
    <ContextMenuSub open={open} onOpenChange={setOpen}>
      <ContextMenuSubTrigger className="min-w-56 gap-3">
        <span className="max-w-64 truncate">{service.name}</span>
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="bg-popover/95 supports-backdrop-filter:bg-popover/75 min-w-0 backdrop-blur-sm">
        {open && (
          <ThumbnailActionActivationProvider
            item={props.item}
            action={{ type: "ratings" }}
            activation="onServiceOpen"
          >
            <ContextMenuGroup aria-label={service.name}>
              <div className="p-2">
                <RatingMenuControls {...props} />
              </div>
            </ContextMenuGroup>
          </ThumbnailActionActivationProvider>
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
  const actions = useThumbnailRatingActions();
  const disabled = actions.isPending(serviceKey, fileId);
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
