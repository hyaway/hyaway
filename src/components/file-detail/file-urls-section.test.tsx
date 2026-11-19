// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { FileUrlsSection } from "./file-urls-section";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

const data = {
  file_id: 42,
  duration: null,
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "PNG",
  has_audio: null,
  hash: "fixture",
  height: 200,
  width: 200,
  mime: "image/png",
  num_frames: null,
  num_words: null,
  size: 1,
} satisfies FileMetadata;

afterEach(cleanup);

it("orders URLs by domain and then full URL without changing the metadata", () => {
  const knownUrls = [
    "https://zebra.example/first",
    "https://alpha.example/z",
    "https://alpha.example/a",
  ];
  render(<FileUrlsSection data={{ ...data, known_urls: knownUrls }} />);

  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual([
    "https://alpha.example/a",
    "https://alpha.example/z",
    "https://zebra.example/first",
  ]);
  expect(knownUrls).toEqual([
    "https://zebra.example/first",
    "https://alpha.example/z",
    "https://alpha.example/a",
  ]);
});

it.each([undefined, []])("omits the section when URLs are %j", (knownUrls) => {
  const { container } = render(
    <FileUrlsSection data={{ ...data, known_urls: knownUrls }} />,
  );
  expect(container.childElementCount).toBe(0);
});

it("preserves raw invalid URLs and their fallback ordering", () => {
  render(
    <FileUrlsSection
      data={{
        ...data,
        known_urls: ["invalid URL", "https://alpha.example/a"],
      }}
    />,
  );
  const links = screen.getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "https://alpha.example/a",
    "invalid URL",
  ]);
  expect(links[1].textContent).toBe("invalid URL");
});
