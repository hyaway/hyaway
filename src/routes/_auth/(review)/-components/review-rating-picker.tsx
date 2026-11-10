// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { IconHeart } from "@tabler/icons-react";
import type {
  FileMetadata,
  IncDecRatingServiceInfo,
  LikeRatingServiceInfo,
  NumericalRatingServiceInfo,
  RatingServiceInfo,
  RatingValue,
} from "@/integrations/hydrus-api/models";

import type { RatingTarget } from "@/lib/file-rating-operations";
import {
  Permission,
  ServiceType,
  isIncDecRatingService,
  isLikeRatingService,
  isNumericalRatingService,
} from "@/integrations/hydrus-api/models";
import { useFileRatingOperations } from "@/hooks/use-file-rating-operations";
import { useReviewRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useReviewQueueCurrentFileId } from "@/stores/review-queue-store";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import { useShapeIcons } from "@/components/ratings/use-shape-icons";
import { CrossedOutIcon } from "@/components/ratings/crossed-out-icon";
import {
  getDislikeColors,
  getLikeColors,
  getNumericalFilledColors,
} from "@/components/ratings/rating-colors";
import {
  IncDecRatingControl,
  LikeDislikeControl,
  NumericalRatingControl,
} from "@/components/ratings/rating-controls";
import { BottomNavButton } from "@/components/ui-primitives/bottom-nav-button";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui-primitives/popover";
import { ScrollArea } from "@/components/ui-primitives/scroll-area";
import { Separator } from "@/components/ui-primitives/separator";

/**
 * Hook to get enabled rating services for review mode.
 * Returns services that are not excluded + relevant metadata.
 */
export function useEnabledReviewRatingServices() {
  const { ratingServices: enabledServices, isLoading } =
    useReviewRatingServices();
  const { hasPermission, isFetched: permissionsFetched } = usePermissions();
  const canEditRatings = hasPermission(Permission.EDIT_FILE_RATINGS);

  return {
    enabledServices,
    isLoading: isLoading || !permissionsFetched,
    canEditRatings,
    hasEnabledServices: enabledServices.length > 0,
    isSingleService: enabledServices.length === 1,
  };
}

interface ReviewRatingButtonProps {
  /** Additional class name */
  className?: string;
  /** Truncate label at max characters */
  truncateLabel?: boolean;
}

/**
 * Rating button for review footer.
 * - Hidden when no permission or no services enabled
 * - Single service: click does primary action (except numeric > 5), context menu for secondary
 * - Multiple services: click opens popover with all controls
 */
export function ReviewRatingButton({
  className,
  truncateLabel,
}: ReviewRatingButtonProps) {
  const operations = useFileRatingOperations();
  const {
    enabledServices,
    isLoading,
    canEditRatings,
    hasEnabledServices,
    isSingleService,
  } = useEnabledReviewRatingServices();

  const placeholderLabel =
    enabledServices.length === 1
      ? (enabledServices[0]?.[1].name ?? "Rate")
      : "Rate";

  const currentFileId = useReviewQueueCurrentFileId();
  const { data: currentMetadata } = useGetSingleFileMetadata(
    currentFileId ?? 0,
  );

  // Keep footer layout stable even when ratings are unavailable/disabled.
  if (isLoading || !canEditRatings || !hasEnabledServices || !currentFileId) {
    return (
      <BottomNavButton
        label={placeholderLabel}
        icon={<IconHeart className="size-6" />}
        disabled
        className={cn("pointer-events-none invisible", className)}
        truncateLabel={truncateLabel}
      />
    );
  }

  // Single service mode: special behavior based on service type
  if (isSingleService && enabledServices[0]) {
    const [serviceKey, service] = enabledServices[0];
    const currentRating = currentMetadata?.ratings?.[serviceKey] ?? null;

    // Otherwise use single-service optimized button
    return (
      <SingleServiceRatingButton
        serviceKey={serviceKey}
        service={service}
        target={currentMetadata ?? { file_id: currentFileId }}
        operations={operations}
        currentRating={currentRating}
        className={className}
        truncateLabel={truncateLabel}
      />
    );
  }

  // Multi-service mode: show popover
  return (
    <MultiServiceRatingButton
      services={enabledServices}
      metadata={currentMetadata}
      operations={operations}
      className={className}
      truncateLabel={truncateLabel}
    />
  );
}

// ============================================================================
// Single Service Mode
// ============================================================================

interface SingleServiceRatingButtonProps {
  serviceKey: string;
  service: RatingServiceInfo;
  target: RatingTarget;
  operations: ReturnType<typeof useFileRatingOperations>;
  currentRating: RatingValue;
  className?: string;
  truncateLabel?: boolean;
}

function SingleServiceRatingButton({
  serviceKey,
  service,
  target,
  operations,
  currentRating,
  className,
  truncateLabel,
}: SingleServiceRatingButtonProps) {
  switch (service.type) {
    case ServiceType.RATING_LIKE:
      return (
        <LikeDislikeRatingButton
          serviceKey={serviceKey}
          service={service}
          target={target}
          operations={operations}
          currentRating={currentRating as boolean | null}
          className={className}
          truncateLabel={truncateLabel}
        />
      );
    case ServiceType.RATING_INC_DEC:
      return (
        <IncDecRatingButton
          serviceKey={serviceKey}
          service={service}
          target={target}
          operations={operations}
          currentRating={(currentRating as number | null) ?? 0}
          className={className}
          truncateLabel={truncateLabel}
        />
      );
    case ServiceType.RATING_NUMERICAL:
      return (
        <NumericRatingButton
          serviceKey={serviceKey}
          service={service}
          target={target}
          operations={operations}
          currentRating={currentRating as number | null}
          className={className}
          truncateLabel={truncateLabel}
        />
      );
    default:
      service satisfies never;
      throw new Error("Unhandled rating service type.");
  }
}

// ----------------------------------------------------------------------------
// Like/Dislike: click = toggle like, right-click = toggle dislike
// ----------------------------------------------------------------------------

interface LikeDislikeRatingButtonProps {
  serviceKey: string;
  service: LikeRatingServiceInfo;
  target: RatingTarget;
  operations: ReturnType<typeof useFileRatingOperations>;
  currentRating: boolean | null;
  className?: string;
  truncateLabel?: boolean;
}

function LikeDislikeRatingButton({
  serviceKey,
  service,
  target,
  operations,
  currentRating,
  className,
  truncateLabel,
}: LikeDislikeRatingButtonProps) {
  const isPending = operations.isPending(serviceKey, target.file_id);
  const { filled: FilledIcon, outline: OutlineIcon } = useShapeIcons(
    serviceKey,
    service.star_shape,
  );

  const isLiked = currentRating === true;
  const isDisliked = currentRating === false;
  const likeColors = getLikeColors(service);
  const dislikeColors = getDislikeColors(service);

  const icon = isLiked ? (
    <FilledIcon
      className="size-6"
      style={{ color: likeColors.brush, stroke: likeColors.pen }}
    />
  ) : isDisliked ? (
    <CrossedOutIcon
      className="size-6"
      style={{ color: dislikeColors.brush, stroke: dislikeColors.pen }}
    >
      <FilledIcon className="size-6" />
    </CrossedOutIcon>
  ) : (
    <OutlineIcon className="size-6" />
  );

  const handlePrimaryAction = () => {
    // If any rating exists, clear it. Otherwise set to like.
    operations.execute(
      { type: "set", serviceKey, value: currentRating !== null ? null : true },
      target,
    );
  };

  const handleSecondaryAction = (e: React.MouseEvent) => {
    e.preventDefault();
    // Toggle dislike: null -> false, false -> null, true -> false
    operations.execute(
      {
        type: "set",
        serviceKey,
        value: currentRating === false ? null : false,
      },
      target,
    );
  };

  return (
    <BottomNavButton
      label={service.name}
      icon={icon}
      onClick={handlePrimaryAction}
      onContextMenu={handleSecondaryAction}
      disabled={isPending}
      className={className}
      truncateLabel={truncateLabel}
    />
  );
}

// ----------------------------------------------------------------------------
// Inc/Dec: click = increment, right-click = decrement
// ----------------------------------------------------------------------------

interface IncDecRatingButtonProps {
  serviceKey: string;
  service: IncDecRatingServiceInfo;
  target: RatingTarget;
  operations: ReturnType<typeof useFileRatingOperations>;
  currentRating: number;
  className?: string;
  truncateLabel?: boolean;
}

function IncDecRatingButton({
  serviceKey,
  service,
  target,
  operations,
  currentRating,
  className,
  truncateLabel,
}: IncDecRatingButtonProps) {
  const isPending = operations.isPending(serviceKey, target.file_id);
  const sign = currentRating > 0 ? "+" : "";

  const handlePrimaryAction = () => {
    operations.execute({ type: "adjust", serviceKey, delta: 1 }, target);
  };

  const handleSecondaryAction = (e: React.MouseEvent) => {
    e.preventDefault();
    operations.execute({ type: "adjust", serviceKey, delta: -1 }, target);
  };

  return (
    <BottomNavButton
      label={service.name}
      customContent={
        <span className="short:text-base text-lg font-semibold tabular-nums">
          {sign}
          {currentRating}
        </span>
      }
      onClick={handlePrimaryAction}
      onContextMenu={handleSecondaryAction}
      disabled={isPending}
      className={className}
      truncateLabel={truncateLabel}
    />
  );
}

// ----------------------------------------------------------------------------
// Numeric: opens popover with star options
// ----------------------------------------------------------------------------

interface NumericRatingButtonProps {
  serviceKey: string;
  service: NumericalRatingServiceInfo;
  target: RatingTarget;
  operations: ReturnType<typeof useFileRatingOperations>;
  currentRating: number | null;
  className?: string;
  truncateLabel?: boolean;
}

function NumericRatingButton({
  serviceKey,
  service,
  target,
  operations,
  currentRating,
  className,
  truncateLabel,
}: NumericRatingButtonProps) {
  const [open, setOpen] = useState(false);
  const isPending = operations.isPending(serviceKey, target.file_id);
  const { filled: FilledIcon, outline: OutlineIcon } = useShapeIcons(
    serviceKey,
    service.star_shape,
  );

  const { max_stars: maxStars, min_stars: minStars } = service;
  const filledColors = getNumericalFilledColors(service);

  // Show star count when rated, otherwise show outline icon
  const content =
    currentRating !== null ? (
      <span className="flex items-center gap-0.5">
        <FilledIcon
          className="size-4"
          style={{ color: filledColors.brush, stroke: filledColors.pen }}
        />
        <span className="text-base font-semibold tabular-nums">
          {currentRating}
        </span>
      </span>
    ) : (
      <OutlineIcon className="size-6" />
    );

  const handleSetRating = (rating: RatingValue) => {
    operations.execute({ type: "set", serviceKey, value: rating }, target);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <BottomNavButton
            label={service.name}
            customContent={content}
            disabled={isPending}
            className={className}
            data-menu-open={open}
            truncateLabel={truncateLabel}
          />
        }
      />
      <PopoverContent
        side="top"
        align="center"
        sideOffset={8}
        className="w-auto p-0"
      >
        <ScrollArea viewportClassName="max-h-(--available-height) p-4">
          <div className="flex flex-col gap-4">
            <span className="text-muted-foreground text-xs">
              {service.name}
            </span>
            <NumericalRatingControl
              value={currentRating}
              minStars={minStars}
              maxStars={maxStars}
              serviceKey={serviceKey}
              starShape={service.star_shape}
              onChange={handleSetRating}
              disabled={isPending}
              filledColors={filledColors}
            />
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

// ============================================================================
// Multi Service Mode (Popover)
// ============================================================================

interface MultiServiceRatingButtonProps {
  services: Array<[string, RatingServiceInfo]>;
  metadata?: FileMetadata;
  operations: ReturnType<typeof useFileRatingOperations>;
  className?: string;
  truncateLabel?: boolean;
}

function MultiServiceRatingButton({
  services,
  metadata,
  operations,
  className,
  truncateLabel,
}: MultiServiceRatingButtonProps) {
  const [open, setOpen] = useState(false);

  // Get first service icon for button display (only used for single service)
  const firstEntry = services[0] as [string, RatingServiceInfo] | undefined;
  const firstServiceKey = firstEntry ? firstEntry[0] : "";
  const firstService = firstEntry ? firstEntry[1] : undefined;
  const { filled: FirstFilledIcon, outline: FirstOutlineIcon } = useShapeIcons(
    firstServiceKey,
    firstService?.star_shape,
  );

  // Use service name if single service, otherwise generic "Rate"
  const isSingleService = services.length === 1;
  const label = isSingleService ? (firstService?.name ?? "Rate") : "Rate";

  // For single numeric service, show the rating value like NumericRatingButton
  const firstRating = metadata?.ratings?.[firstServiceKey] ?? null;
  const showNumericValue =
    isSingleService &&
    firstService !== undefined &&
    isNumericalRatingService(firstService) &&
    firstRating !== null;
  const numericFilledColors =
    firstService && isNumericalRatingService(firstService)
      ? getNumericalFilledColors(firstService)
      : { brush: "#F59E0B", pen: "#000000" };

  const content = showNumericValue ? (
    <span className="flex items-center gap-0.5">
      <FirstFilledIcon
        className="size-4"
        style={{
          color: numericFilledColors.brush,
          stroke: numericFilledColors.pen,
        }}
      />
      <span className="text-base font-semibold tabular-nums">
        {firstRating as number}
      </span>
    </span>
  ) : isSingleService ? (
    <FirstOutlineIcon className="size-6" />
  ) : (
    <IconHeart className="size-6" />
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <BottomNavButton
            label={label}
            customContent={content}
            className={className}
            data-menu-open={open}
            truncateLabel={truncateLabel}
          />
        }
      />
      <PopoverContent
        side="top"
        align="center"
        sideOffset={8}
        className="w-80 max-w-[90vw] p-0"
      >
        <ScrollArea viewportClassName="max-h-(--available-height) p-4">
          <div className="flex flex-col gap-4">
            {services.map(([serviceKey, service], index) => (
              <div key={serviceKey} className="flex flex-col gap-4">
                {index > 0 && <Separator />}
                <ServiceRatingControl
                  serviceKey={serviceKey}
                  service={service}
                  fileId={metadata?.file_id ?? 0}
                  operations={operations}
                />
              </div>
            ))}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

interface ServiceRatingControlProps {
  serviceKey: string;
  service: RatingServiceInfo;
  fileId: number;
  operations: ReturnType<typeof useFileRatingOperations>;
}

function ServiceRatingControl({
  serviceKey,
  service,
  fileId,
  operations,
}: ServiceRatingControlProps) {
  // Get rating directly from the query - this will update when cache updates
  const { data: metadata } = useGetSingleFileMetadata(fileId);
  const currentRating = metadata?.ratings?.[serviceKey] ?? null;

  const isPending = operations.isPending(serviceKey, fileId);
  const target = metadata ?? { file_id: fileId };

  const handleSetRating = (rating: RatingValue) => {
    operations.execute({ type: "set", serviceKey, value: rating }, target);
  };

  // Numerical ratings with star grid need vertical layout
  const isStarGrid = isNumericalRatingService(service) && service.max_stars < 6;

  return (
    <div
      className={cn(
        "flex gap-3",
        isStarGrid
          ? "flex-col-reverse items-start"
          : "items-center justify-between",
      )}
    >
      {/* Rating control based on type */}
      {isLikeRatingService(service) && (
        <LikeDislikeControl
          value={currentRating as boolean | null}
          serviceKey={serviceKey}
          starShape={service.star_shape}
          onChange={handleSetRating}
          disabled={isPending}
          likeColors={getLikeColors(service)}
          dislikeColors={getDislikeColors(service)}
        />
      )}
      {isNumericalRatingService(service) && (
        <NumericalRatingControl
          value={currentRating as number | null}
          minStars={service.min_stars}
          maxStars={service.max_stars}
          serviceKey={serviceKey}
          starShape={service.star_shape}
          onChange={handleSetRating}
          disabled={isPending}
          size="compact"
          filledColors={getNumericalFilledColors(service)}
        />
      )}
      {isIncDecRatingService(service) && (
        <IncDecRatingControl
          value={(currentRating as number | null) ?? 0}
          onAdjust={(delta) =>
            operations.execute({ type: "adjust", serviceKey, delta }, target)
          }
          disabled={isPending}
          service={service}
        />
      )}

      {/* Service label */}
      <span
        className={cn(
          "text-muted-foreground min-w-0 text-xs",
          isStarGrid && "w-full text-right",
        )}
      >
        {service.name}
      </span>
    </div>
  );
}
