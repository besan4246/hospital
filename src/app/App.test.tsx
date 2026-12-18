import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("application routes", () => {
  it("renders the Arabic home page at the root route", () => {
    window.history.pushState({}, "", "/");

    render(<App />);

    expect(
      screen.getByRole("heading", { name: "العيادات والتخصصات" }),
    ).toBeInTheDocument();
  });
});
