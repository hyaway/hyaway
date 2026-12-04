// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Input as InputPrimitive } from "@base-ui/react/input";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "./input-group";
import type * as React from "react";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 file:text-foreground placeholder:text-muted-foreground h-9 w-full min-w-0 rounded-4xl border px-3 py-1 text-base transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-[3px] md:text-sm",
        className,
      )}
      {...props}
    />
  );
}

function SecretInput(props: React.ComponentProps<"input">) {
  const [isVisible, setIsVisible] = useState(false);
  const toggleVisibility = () => setIsVisible((prevState) => !prevState);
  return (
    <InputGroup>
      <InputGroupInput
        autoComplete="off"
        {...props}
        type={isVisible ? "text" : "password"}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          aria-pressed={isVisible}
          onClick={toggleVisibility}
          size="icon-sm"
          aria-label={
            isVisible
              ? `Hide ${props["aria-label"] ?? "field"}`
              : `Show ${props["aria-label"] ?? "field"}`
          }
        >
          {isVisible ? <IconEyeOff /> : <IconEye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

export { Input, SecretInput };
