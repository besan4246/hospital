import { describe, expect, it } from "vitest";
import type { Booking, BookingDetails } from "../../domain/models/booking";
import { createBookingRecord } from "../../domain/rules/booking-rules";
import {
  BOOKING_STORAGE_KEY,
  BookingStorageError,
  LocalStorageBookingRepository,
} from "./local-storage-booking-repository";
import type { ExclusiveLockProvider } from "./booking-repository";

class MemoryStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

class SerialLockProvider implements ExclusiveLockProvider {
  private pending = Promise.resolve();

  request<T>(
    _name: string,
    _options: { mode: "exclusive" },
    callback: () => T | PromiseLike<T>,
  ): Promise<T> {
    const operation = this.pending.then(callback);
    this.pending = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }
}

const now = new Date(2026, 0, 10, 8, 0);

function createBooking(
  id: string,
  slotId = "slot-1",
): Booking {
  const details: BookingDetails = {
    patientName: "اسم تجريبي",
    phone: "+1 234-567-890",
    symptoms: ["headache"],
  };
  return createBookingRecord(
    details,
    {
      id: slotId,
      doctorId: "doctor-1",
      clinicId: "clinic-1",
      serviceId: "consultation",
      startsAt: new Date(2026, 0, 10, 20, 0),
      endsAt: new Date(2026, 0, 10, 20, 30),
      status: "available",
    },
    { id, referenceNumber: `HAB-${id.toUpperCase()}` },
    now,
  );
}

describe("local storage booking repository", () => {
  it("persists and restores bookings with date values", async () => {
    const storage = new MemoryStorage();
    const repository = new LocalStorageBookingRepository(
      storage,
      new SerialLockProvider(),
    );
    const booking = createBooking("booking-1");

    expect(await repository.create(booking, now)).toEqual({
      ok: true,
      booking,
    });

    const restored = new LocalStorageBookingRepository(
      storage,
      new SerialLockProvider(),
    ).findById("booking-1");

    expect(restored?.createdAt).toEqual(booking.createdAt);
    expect(restored?.slot.startsAt).toEqual(booking.slot.startsAt);
    expect(restored?.symptoms).toEqual(["headache"]);
  });

  it("serializes concurrent same-slot attempts and permits only one", async () => {
    const repository = new LocalStorageBookingRepository(
      new MemoryStorage(),
      new SerialLockProvider(),
    );

    const results = await Promise.all([
      repository.create(createBooking("booking-1"), now),
      repository.create(createBooking("booking-2"), now),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual([
      { ok: false, reason: "appointment-unavailable" },
    ]);
  });

  it("releases a slot after an eligible cancellation", async () => {
    const repository = new LocalStorageBookingRepository(
      new MemoryStorage(),
      new SerialLockProvider(),
    );
    const booking = createBooking("booking-1");
    await repository.create(booking, now);

    const cancellation = await repository.cancel(
      booking.id,
      new Date(booking.slot.startsAt.getTime() - 12 * 60 * 60 * 1000),
    );

    expect(cancellation.ok).toBe(true);
    expect(repository.getBookedSlotIds()).toEqual(new Set());
    expect(repository.findById(booking.id)?.status).toBe("cancelled");
  });

  it("fails closed without cross-tab locks and reports corrupted storage", async () => {
    const storage = new MemoryStorage();
    const unlockedRepository = new LocalStorageBookingRepository(storage);

    expect(await unlockedRepository.create(createBooking("booking-1"), now)).toEqual({
      ok: false,
      reason: "cross-tab-lock-unavailable",
    });

    storage.setItem(BOOKING_STORAGE_KEY, "{");
    expect(() => unlockedRepository.list()).toThrow(BookingStorageError);
  });
});
