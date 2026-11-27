// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext } from "react";
import type { FileActionExecutor } from "./file-action-executor";

export const FileActionExecutorContext =
  createContext<FileActionExecutor | null>(null);

export const FileTagsFileIdContext = createContext<number | undefined>(
  undefined,
);
