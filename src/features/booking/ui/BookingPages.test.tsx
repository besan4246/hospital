import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../../../app/App";
import { StaticClinicCatalogRepository } from "../../../data/repositories/static-clinic-catalog-repository";
import type {
  BookingRepository,
  CancelStoredBookingResult,
  CreateBookingResult,
} from "../../../data/repositories/booking-repository";
import type { Booking } from "../../../domain/models/booking";
import { cancelBooking, isSlotAvailableForBooking } from "../../../domain/rules/booking-rules";
import { BookingUseCases } from "../application/booking-use-cases";

class InMemoryBookingRepository implements BookingRepository {
  bookings: Booking[] = [];

  list() {
    return this.bookings.map((booking) => booking);
  }

  findById(bookingId: string) {
    return this.bookings.find((booking) => booking.id === bookingId);
  }

  getBookedSlotIds() {
    return new Set(
      this.bookings
        .filter((booking) => booking.status === "confirmed")
        .map((booking) => booking.slot.id),
    );
  }

  async create(booking: Booking, now: Date): Promise<CreateBookingResult> {
    if (
      !isSlotAvailableForBooking(
        { ...booking.slot, status: "available" },
        this.bookings,
        now,
      )
    ) {
      return { ok: false, reason: "appointment-unavailable" };
    }

    this.bookings.push(booking);
    return { ok: true, booking };
  }

  async cancel(
    bookingId: string,
    now: Date,
  ): Promise<CancelStoredBookingResult> {
    const index = this.bookings.findIndex((booking) => booking.id === bookingId);
    if (index < 0) {
      return { ok: false, reason: "booking-not-found" };
    }
    const result = cancelBooking(this.bookings[index], now);
    if (result.ok) {
      this.bookings[index] = result.booking;
    }
    return result;
  }
}

const now = new Date(2026, 0, 11, 8, 0);

function createBooking(
  id: string,
  startsAt = new Date(2026, 0, 11, 20, 0),
): Booking {
  return {
    id,
    referenceNumber: "HAB-0123456789AB",
    slot: {
      id: `${id}-slot`,
      doctorId: "doctor-layla-hassan",
      clinicId: "pediatrics",
      serviceId: "consultation",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
      status: "booked",
    },
    patientName: "اسم تجريبي",
    phone: "+1 234-567-890",
    email: "person@example.test",
    symptoms: ["headache"],
    notes: "ملاحظة تجريبية",
    status: "confirmed",
    createdAt: now,
  };
}

function createApp(repository = new InMemoryBookingRepository()) {
  const bookingUseCases = new BookingUseCases(
    repository,
    new StaticClinicCatalogRepository(),
    () => new Date(now),
    () => ({ id: "created-booking", referenceNumber: "HAB-ABCDEF012345" }),
  );
  return { repository, bookingUseCases };
}

function openRoute(path: string) {
  window.history.pushState({}, "", path);
}

describe("booking pages", () => {
  it("creates and confirms a booking with a clear reference", async () => {
    const user = userEvent.setup();
    const { repository, bookingUseCases } = createApp();
    openRoute("/doctors/doctor-layla-hassan");
    render(
      <App
        bookingUseCases={bookingUseCases}
        nowProvider={() => new Date(now)}
      />,
    );

    await user.click(screen.getAllByRole("radio")[0]);
    await user.click(screen.getByRole("link", { name: "متابعة الحجز" }));

    await user.type(screen.getByLabelText("اسم صاحب الموعد"), "اسم تجريبي");
    await user.type(screen.getByLabelText("رقم الهاتف"), "+1 234-567-890");
    await user.click(screen.getByRole("checkbox", { name: "صداع" }));
    await user.click(screen.getByRole("button", { name: "تأكيد الحجز" }));

    expect(await screen.findByText("تم تأكيد الحجز بنجاح.")).toBeInTheDocument();
    expect(screen.getByText(/HAB-ABCDEF012345/)).toBeInTheDocument();
    expect(screen.getByText("اسم تجريبي")).toBeInTheDocument();
    expect(repository.list()).toHaveLength(1);
    expect(repository.list()[0].status).toBe("confirmed");
  });

  it("keeps symptoms out of the list and shows stored contact and symptoms in details", async () => {
    const user = userEvent.setup();
    const { repository, bookingUseCases } = createApp();
    repository.bookings.push(createBooking("booking-1"));
    openRoute("/appointments");
    render(<App bookingUseCases={bookingUseCases} />);

    expect(screen.getByRole("heading", { name: "حجوزاتي" })).toBeInTheDocument();
    expect(screen.queryByText("صداع")).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "عرض التفاصيل" }));

    expect(screen.getByText("رقم الهاتف")).toBeInTheDocument();
    expect(screen.getByText("+1 234-567-890")).toBeInTheDocument();
    expect(screen.getByText("الأعراض المحددة")).toBeInTheDocument();
    expect(screen.getByText("صداع")).toBeInTheDocument();
    expect(screen.getByText("ملاحظة تجريبية")).toBeInTheDocument();
  });

  it("does not invent symptom details when a stored booking has none", () => {
    const { repository, bookingUseCases } = createApp();
    repository.bookings.push({
      ...createBooking("booking-without-symptoms"),
      symptoms: [],
      notes: undefined,
    });
    openRoute("/appointments/booking-without-symptoms");
    render(<App bookingUseCases={bookingUseCases} />);

    expect(screen.queryByText("الحجز غير موجود")).not.toBeInTheDocument();
    expect(screen.queryByText("الأعراض المحددة")).not.toBeInTheDocument();
    expect(screen.queryByText("الملاحظات")).not.toBeInTheDocument();
  });

  it("reports an ineligible cancellation and leaves the booking confirmed", async () => {
    const user = userEvent.setup();
    const { repository, bookingUseCases } = createApp();
    repository.bookings.push(
      createBooking("booking-1", new Date(2026, 0, 11, 19, 59)),
    );
    openRoute("/appointments/booking-1");
    render(<App bookingUseCases={bookingUseCases} />);

    await user.click(screen.getByRole("button", { name: "إلغاء الحجز" }));

    expect(
      await screen.findByText(/انتهت مهلة الإلغاء/),
    ).toBeInTheDocument();
    expect(repository.findById("booking-1")?.status).toBe("confirmed");
  });

  it("shows a clear message for a missing booking without exposing another booking", () => {
    const { repository, bookingUseCases } = createApp();
    repository.bookings.push(createBooking("existing-booking"));
    openRoute("/appointments/missing-booking");
    render(<App bookingUseCases={bookingUseCases} />);

    expect(screen.getByText("الحجز غير موجود")).toBeInTheDocument();
    expect(screen.queryByText("اسم تجريبي")).not.toBeInTheDocument();
  });
});
