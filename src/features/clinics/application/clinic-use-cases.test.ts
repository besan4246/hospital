import { describe, expect, it } from "vitest";
import { StaticClinicCatalogRepository } from "../../../data/repositories/static-clinic-catalog-repository";
import {
  getDoctorPageData,
  listClinicDirectory,
  searchClinicDirectory,
} from "./clinic-use-cases";

const repository = new StaticClinicCatalogRepository();

describe("clinic use cases", () => {
  it("lists clinics with their associated doctors", () => {
    const directory = listClinicDirectory(repository);

    expect(directory).toHaveLength(3);
    expect(
      directory.find((entry) => entry.clinic.id === "pediatrics")?.doctors,
    ).toContainEqual(
      expect.objectContaining({ id: "doctor-layla-hassan" }),
    );
  });

  it("searches clinic, specialty, and doctor names after trimming whitespace", () => {
    expect(searchClinicDirectory("  د. ليلى حسن  ", repository)).toEqual([
      expect.objectContaining({
        clinic: expect.objectContaining({ id: "pediatrics" }),
        doctors: [expect.objectContaining({ id: "doctor-layla-hassan" })],
      }),
    ]);

    expect(
      searchClinicDirectory("أمراض القلب", repository).map(
        (entry) => entry.clinic.id,
      ),
    ).toEqual(["cardiology"]);
  });

  it("returns an empty result for an unmatched search", () => {
    expect(searchClinicDirectory("طبيب غير موجود", repository)).toEqual([]);
  });

  it("returns a doctor page with valid available slots, or no page for an unknown doctor", () => {
    const now = new Date(2026, 0, 11, 8, 0);
    const page = getDoctorPageData(
      "doctor-layla-hassan",
      repository,
      now,
    );

    expect(page?.clinic.id).toBe("pediatrics");
    expect(page?.appointments.length).toBeGreaterThan(0);
    expect(
      getDoctorPageData("missing-doctor", repository, now),
    ).toBeUndefined();
  });
});
