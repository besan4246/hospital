import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import { App } from "../../../app/App";
import { StaticClinicCatalogRepository } from "../../../data/repositories/static-clinic-catalog-repository";

function openRoute(path: string) {
  window.history.pushState({}, "", path);
}

function createEmptyRepository(): ClinicCatalogRepository {
  return {
    listClinics: () => [],
    findClinicById: () => undefined,
    listDoctors: () => [],
    listDoctorsByClinic: () => [],
    findDoctorById: () => undefined,
    findServiceById: () => undefined,
    listSchedulesByDoctor: () => [],
  };
}

describe("clinic and doctor pages", () => {
  it("finds doctors after trimming extra search whitespace", async () => {
    const user = userEvent.setup();
    openRoute("/");
    render(<App repository={new StaticClinicCatalogRepository()} />);

    await user.type(
      screen.getByRole("searchbox", {
        name: "ابحث عن عيادة أو تخصص أو طبيب",
      }),
      "  د. ليلى حسن  ",
    );

    expect(
      screen.getByRole("link", { name: /د\. ليلى حسن/ }),
    ).toHaveAttribute("href", "/doctors/doctor-layla-hassan");
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("shows a clear empty state without result cards or booking buttons", async () => {
    const user = userEvent.setup();
    openRoute("/");
    render(<App repository={new StaticClinicCatalogRepository()} />);

    await user.type(
      screen.getByRole("searchbox", {
        name: "ابحث عن عيادة أو تخصص أو طبيب",
      }),
      "تخصص غير موجود",
    );

    expect(screen.getByText("لا توجد نتائج مطابقة")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows an empty state when no clinics are available", () => {
    openRoute("/");
    render(<App repository={createEmptyRepository()} />);

    expect(
      screen.getByText("لا توجد عيادات متاحة حاليًا"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("filters appointment times by day and clears the time when the day changes", async () => {
    const user = userEvent.setup();
    openRoute("/doctors/doctor-layla-hassan");
    render(<App repository={new StaticClinicCatalogRepository()} />);

    const daySelect = screen.getByRole("combobox", { name: "اليوم" });
    const timeSelect = screen.getByRole("combobox", { name: "الوقت" });
    expect(timeSelect).toBeDisabled();

    const [firstDay, secondDay] = Array.from(daySelect.querySelectorAll("option"))
      .filter((option) => option.value !== "");
    if (!firstDay || !secondDay) {
      throw new Error("The doctor page must provide appointments on multiple days.");
    }

    await user.selectOptions(daySelect, firstDay.value);
    expect(timeSelect).toBeEnabled();

    const firstDayTimes = Array.from(timeSelect.querySelectorAll("option"))
      .filter((option) => option.value !== "")
      .map((option) => option.value);
    const firstTimeId = firstDayTimes[0];
    if (!firstTimeId) {
      throw new Error("The selected day must provide at least one appointment.");
    }

    await user.selectOptions(timeSelect, firstTimeId);
    expect(
      screen.getByRole("link", { name: "متابعة الحجز" }),
    ).toHaveAttribute(
      "href",
      `/booking/doctor-layla-hassan/${encodeURIComponent(firstTimeId)}`,
    );

    await user.selectOptions(daySelect, secondDay.value);
    expect(timeSelect).toHaveValue("");
    expect(
      screen.queryByRole("link", { name: "متابعة الحجز" }),
    ).not.toBeInTheDocument();

    const secondDayTimes = Array.from(timeSelect.querySelectorAll("option"))
      .filter((option) => option.value !== "")
      .map((option) => option.value);
    expect(secondDayTimes).not.toEqual(firstDayTimes);
  });
});
