import assert from "node:assert/strict";
import {
  After,
  AfterAll,
  Before,
  BeforeAll,
  Given,
  Then,
  When,
  World,
  setWorldConstructor,
} from "@cucumber/cucumber";
import { JSDOM } from "jsdom";
import { StaticClinicCatalogRepository } from "../../../src/data/repositories/static-clinic-catalog-repository";
import {
  BOOKING_STORAGE_KEY,
  LocalStorageBookingRepository,
} from "../../../src/data/repositories/local-storage-booking-repository";
import type { ExclusiveLockProvider } from "../../../src/data/repositories/booking-repository";
import type { Booking } from "../../../src/domain/models/booking";
import { createBookingRecord } from "../../../src/domain/rules/booking-rules";
import { getDoctorPageData } from "../../../src/features/clinics/application/clinic-use-cases";
import { BookingUseCases } from "../../../src/features/booking/application/booking-use-cases";
import type { Symptom } from "../../../src/domain/models/symptom";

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

class US02World extends World {
  storage = new MemoryStorage();
  locks = new SerialLockProvider();
  catalog = new StaticClinicCatalogRepository();
  repository = new LocalStorageBookingRepository(this.storage, this.locks);
  now = new Date(2026, 0, 10, 8, 0);
  details = {
    patientName: "مريض تجريبي",
    phone: "+1 234-567-890",
    email: "",
    symptoms: ["headache"] as Symptom[],
    notes: "ملاحظة تجريبية",
  };
  slotId = "";
  bookingId = "";
  missingField = "";
  cancellationResult: unknown;
  private identifier = 0;

  bookingUseCases = this.createUseCases();

  private createUseCases() {
    return new BookingUseCases(
      this.repository,
      this.catalog,
      () => new Date(this.now),
      () => {
        this.identifier += 1;
        const suffix = this.identifier.toString(16).toUpperCase().padStart(12, "0");
        return {
          id: `booking-${this.identifier}`,
          referenceNumber: `HAB-${suffix}`,
        };
      },
    );
  }

  reloadRepository() {
    this.repository = new LocalStorageBookingRepository(this.storage, this.locks);
    this.bookingUseCases = this.createUseCases();
  }

  async renderApp(path: string) {
    const [{ createElement }, { cleanup, render }, { App }] = await Promise.all([
      import("react"),
      import("@testing-library/react"),
      import("../../../src/app/App.tsx"),
    ]);

    cleanup();
    window.history.pushState({}, "", path);
    render(
      createElement(App, {
        repository: this.catalog,
        bookingUseCases: this.bookingUseCases,
        nowProvider: () => new Date(this.now),
      }),
    );
  }

  getFirstAvailableSlotId(): string {
    const page = getDoctorPageData(
      "doctor-layla-hassan",
      this.catalog,
      this.now,
      this.bookingUseCases.getBookedSlotIds(),
    );
    const slot = page?.appointments[0];
    if (!slot) {
      throw new Error("The US-02 test fixture must provide an available slot.");
    }
    return slot.id;
  }

  async seedConfirmedBooking(): Promise<Booking> {
    this.slotId = this.getFirstAvailableSlotId();
    const result = await this.bookingUseCases.createBooking({
      doctorId: "doctor-layla-hassan",
      slotId: this.slotId,
      details: this.details,
    });
    if (!result.ok) {
      throw new Error(`Could not seed a confirmed booking: ${result.reason}`);
    }
    this.bookingId = result.booking.id;
    return result.booking;
  }

  seedBooking(
    status: Booking["status"] = "confirmed",
    symptoms: Symptom[] = ["headache"],
  ): Booking {
    const page = getDoctorPageData(
      "doctor-layla-hassan",
      this.catalog,
      this.now,
      new Set(),
    );
    const slot = page?.appointments.find(
      (appointment) => appointment.id === this.slotId,
    );
    if (!slot) {
      throw new Error("The requested US-02 test slot is unavailable.");
    }

    const booking = createBookingRecord(
      { ...this.details, symptoms },
      slot,
      {
        id: "booking-seed",
        referenceNumber: "HAB-000000000001",
      },
      this.now,
    );
    const savedBooking = { ...booking, status };
    this.storage.setItem(
      BOOKING_STORAGE_KEY,
      JSON.stringify([savedBooking]),
    );
    this.bookingId = savedBooking.id;
    return savedBooking;
  }
}

setWorldConstructor(US02World);

let dom: JSDOM;

BeforeAll(() => {
  dom = new JSDOM("<!doctype html><html lang='ar' dir='rtl'><body></body></html>", {
    url: "http://localhost/",
  });

  const browser = dom.window;
  const globals = {
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    HTMLElement: browser.HTMLElement,
    Node: browser.Node,
    MutationObserver: browser.MutationObserver,
    Event: browser.Event,
    MouseEvent: browser.MouseEvent,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  }
});

Before(async function () {
  const { cleanup } = await import("@testing-library/react");
  cleanup();
  window.history.pushState({}, "", "/");
});

After(async function () {
  const { cleanup } = await import("@testing-library/react");
  cleanup();
});

AfterAll(() => {
  dom.window.close();
});

async function openBookingForm(world: US02World) {
  await world.renderApp("/doctors/doctor-layla-hassan");
  const [{ screen }, { default: userEvent }] = await Promise.all([
    import("@testing-library/react"),
    import("@testing-library/user-event"),
  ]);
  const slot = screen.getAllByRole("radio")[0].getAttribute("value");
  if (!slot) {
    throw new Error("The appointment option has no slot identifier.");
  }
  world.slotId = slot;
  await userEvent.setup().click(screen.getAllByRole("radio")[0]);
  await userEvent.setup().click(
    screen.getByRole("link", { name: "متابعة الحجز" }),
  );
}

async function completeBookingForm(
  world: US02World,
  omittedField = "",
) {
  const [{ screen }, { default: userEvent }] = await Promise.all([
    import("@testing-library/react"),
    import("@testing-library/user-event"),
  ]);
  const user = userEvent.setup();

  if (omittedField !== "اسم المريض") {
    await user.type(
      screen.getByLabelText("اسم صاحب الموعد"),
      world.details.patientName,
    );
  }
  if (omittedField !== "رقم الهاتف") {
    await user.type(screen.getByLabelText("رقم الهاتف"), world.details.phone);
  }
  if (world.details.email) {
    await user.type(screen.getByLabelText(/البريد الإلكتروني/), world.details.email);
  }
  if (omittedField !== "الأعراض") {
    await user.click(
      screen.getByRole("checkbox", { name: "صداع" }),
    );
  }
  if (world.details.notes) {
    await user.type(screen.getByLabelText(/ملاحظات قصيرة/), world.details.notes);
  }
  await user.click(screen.getByRole("button", { name: "تأكيد الحجز" }));
}

Given(
  "أن موعدًا متاحًا وبياناتًا تجريبية صحيحة لبقية الحقول موجودة",
  function (this: US02World) {
    this.slotId = this.getFirstAvailableSlotId();
  },
);

Given(
  "أن موعدًا متاحًا وبيانات الحجز المطلوبة مكتملة",
  function (this: US02World) {
    this.slotId = this.getFirstAvailableSlotId();
  },
);

Given(
  "أن موعدًا متاحًا وبيانات التواصل والأعراض التجريبية مكتملة",
  function (this: US02World) {
    this.slotId = this.getFirstAvailableSlotId();
  },
);

Given("اسم صاحب الموعد هو {string}", function (
  this: US02World,
  patientName: string,
) {
  this.details.patientName = patientName;
});

Given(
  "أن الموعد أصبح محجوزًا في بيانات المتصفح الحالي",
  async function (this: US02World) {
    this.slotId = this.getFirstAvailableSlotId();
    const result = await this.bookingUseCases.createBooking({
      doctorId: "doctor-layla-hassan",
      slotId: this.slotId,
      details: this.details,
    });
    if (!result.ok) {
      throw new Error(`Could not seed a booked slot: ${result.reason}`);
    }
  },
);

Given(
  "أن للمستخدم بيانات حجز مكتملة وموعدًا متاحًا",
  function (this: US02World) {
    this.slotId = this.getFirstAvailableSlotId();
  },
);

Given(
  "أن حجزًا مؤكدًا محفوظ في المتصفح الحالي",
  async function (this: US02World) {
    await this.seedConfirmedBooking();
  },
);

Given(
  "أن حجزًا مؤكدًا ببيانات تواصل وأعراض تجريبية محفوظ في المتصفح",
  async function (this: US02World) {
    await this.seedConfirmedBooking();
  },
);

Given(
  "أن تفاصيل حجز تجريبي محفوظ لا تحتوي على أعراض",
  function (this: US02World) {
    this.slotId = this.getFirstAvailableSlotId();
    this.seedBooking("confirmed", []);
  },
);

Given(
  "أن معرّف الحجز غير موجود في بيانات المتصفح",
  function (this: US02World) {
    this.slotId = this.getFirstAvailableSlotId();
    this.seedBooking();
    this.bookingId = "missing-booking";
  },
);

Given(
  "أن حجزًا مؤكدًا محفوظًا يبدأ بعد اثنتي عشرة ساعة بالضبط",
  function (this: US02World) {
    this.now = new Date(2026, 0, 10, 21, 0);
    this.slotId = this.getFirstAvailableSlotId();
    this.seedBooking();
  },
);

Given(
  "أن حجزًا مؤكدًا محفوظًا يبدأ بعد أقل من اثنتي عشرة ساعة",
  function (this: US02World) {
    this.now = new Date(2026, 0, 10, 21, 1);
    this.slotId = this.getFirstAvailableSlotId();
    this.seedBooking();
  },
);

Given(
  "أن حجزًا محفوظًا حالته {string}",
  function (this: US02World, status: string) {
    this.slotId = this.getFirstAvailableSlotId();
    if (status !== "ملغى") {
      throw new Error(`Unsupported stored booking status "${status}".`);
    }
    this.seedBooking("cancelled");
  },
);

When(
  "يترك المستخدم {string} فارغًا ويؤكد الحجز",
  async function (this: US02World, field: string) {
    this.missingField = field;
    await openBookingForm(this);
    await completeBookingForm(this, field);
  },
);

When(
  "يُدخل المستخدم بريدًا إلكترونيًا غير صحيح ويؤكد الحجز",
  async function (this: US02World) {
    this.details.email = "not-an-email";
    await openBookingForm(this);
    await completeBookingForm(this);
  },
);

When("يترك المستخدم البريد الإلكتروني الاختياري فارغًا", function (
  this: US02World,
) {
  this.details.email = "";
});

When("يؤكد المستخدم الحجز", async function (this: US02World) {
  await openBookingForm(this);
  await completeBookingForm(this);
});

When(
  "يحاول المستخدم تأكيد حجز الموعد ببيانات مكتملة",
  async function (this: US02World) {
    await this.renderApp(
      `/booking/doctor-layla-hassan/${encodeURIComponent(this.slotId)}`,
    );
  },
);

When("يؤكد المستخدم الحجز نفسه مرتين", async function (this: US02World) {
  await openBookingForm(this);
  await completeBookingForm(this);
  await this.renderApp(
    `/booking/doctor-layla-hassan/${encodeURIComponent(this.slotId)}`,
  );
});

When(
  "يفتح المستخدم قائمة الحجوزات بعد إعادة تحميل الصفحة",
  async function (this: US02World) {
    this.reloadRepository();
    await this.renderApp("/appointments");
  },
);

When("يفتح المستخدم تفاصيل الحجز", async function (this: US02World) {
  await this.renderApp(`/appointments/${encodeURIComponent(this.bookingId)}`);
});

When("يفتح المستخدم تفاصيل ذلك الحجز", async function (this: US02World) {
  await this.renderApp(`/appointments/${encodeURIComponent(this.bookingId)}`);
});

When("يؤكد المستخدم إلغاء الحجز", async function (this: US02World) {
  await this.renderApp(`/appointments/${encodeURIComponent(this.bookingId)}`);
  const [{ screen }, { default: userEvent }] = await Promise.all([
    import("@testing-library/react"),
    import("@testing-library/user-event"),
  ]);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "إلغاء الحجز" }));
});

When("يحاول المستخدم إلغاء الحجز", async function (this: US02World) {
  await this.renderApp(`/appointments/${encodeURIComponent(this.bookingId)}`);
  if (this.repository.findById(this.bookingId)?.status === "cancelled") {
    this.cancellationResult = await this.bookingUseCases.cancelBooking(
      this.bookingId,
    );
    return;
  }

  const [{ screen }, { default: userEvent }] = await Promise.all([
    import("@testing-library/react"),
    import("@testing-library/user-event"),
  ]);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "إلغاء الحجز" }));
});

When(
  "يحاول المستخدم إلغاء الحجز مرة أخرى",
  async function (this: US02World) {
    await this.renderApp(`/appointments/${encodeURIComponent(this.bookingId)}`);
    this.cancellationResult = await this.bookingUseCases.cancelBooking(
      this.bookingId,
    );
  },
);

Then("لا يُنشأ حجز مؤكد", function (this: US02World) {
  assert.equal(
    this.repository.list().filter((booking) => booking.status === "confirmed")
      .length,
    0,
  );
});

Then("تظهر رسالة توضح أن الحقل مطلوب", async function (
  this: US02World,
) {
  const { screen } = await import("@testing-library/react");
  const expected = this.missingField.includes("اسم المريض")
    ? "اسم صاحب الموعد مطلوب."
    : this.missingField.includes("رقم الهاتف")
      ? "رقم الهاتف مطلوب."
      : "اختر عرضًا واحدًا على الأقل.";
  assert.ok(screen.getByText(expected));
});

Then(
  "تظهر رسالة توضح مشكلة تنسيق البريد الإلكتروني",
  async function () {
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByText("تحقق من تنسيق البريد الإلكتروني."));
  },
);

Then(
  "يُنشأ حجز واحد بحالة {string}",
  function (this: US02World, status: string) {
    const bookings = this.repository.list();
    assert.equal(bookings.length, 1);
    assert.equal(bookings[0].status, status === "مؤكد" ? "confirmed" : status);
  },
);

Then(
  "يُنشأ حجز واحد مؤكد باسم صاحب الموعد",
  function (this: US02World) {
    const bookings = this.repository.list();
    assert.equal(bookings.length, 1);
    assert.equal(bookings[0].status, "confirmed");
    assert.equal(bookings[0].patientName, this.details.patientName);
  },
);

Then(
  "تعرض صفحة التأكيد العيادة والطبيب والتاريخ والوقت واسم صاحب الموعد والحالة",
  async function (this: US02World) {
    const { screen } = await import("@testing-library/react");
    assert.ok(await screen.findByText("تم تأكيد الحجز بنجاح."));
    assert.ok(screen.getByText("عيادة الأطفال"));
    assert.ok(screen.getByText("د. ليلى حسن"));
    assert.ok(screen.getByText(this.details.patientName));
    assert.ok(screen.getByText(/حالة الحجز: مؤكد/));
  },
);

Then("تعرض صفحة التأكيد رقمًا مرجعيًا واضحًا للحجز", async function (
  this: US02World,
) {
  const { screen } = await import("@testing-library/react");
  const booking = this.repository.list()[0];
  assert.ok(screen.getByText(new RegExp(booking.referenceNumber)));
});

Then(
  "لا يُنشأ حجز مؤكد إضافي للفترة نفسها",
  function (this: US02World) {
    const sameSlotBookings = this.repository
      .list()
      .filter(
        (booking) =>
          booking.slot.id === this.slotId && booking.status === "confirmed",
      );
    assert.equal(sameSlotBookings.length, 1);
  },
);

Then(
  "تظهر رسالة توضح أن الموعد لم يعد متاحًا",
  async function () {
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByText("الموعد غير متاح"));
  },
);

Then(
  "يوجد حجز مؤكد واحد فقط للفترة في بيانات المتصفح",
  function (this: US02World) {
    const confirmedForSlot = this.repository
      .list()
      .filter(
        (booking) =>
          booking.slot.id === this.slotId && booking.status === "confirmed",
      );
    assert.equal(confirmedForSlot.length, 1);
  },
);

Then(
  "تظهر نتيجة واضحة للمحاولة المكررة دون إنشاء حجز ثانٍ",
  async function () {
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByText("الموعد غير متاح"));
  },
);

Then(
  "يظهر الحجز مع العيادة والطبيب والتاريخ والوقت والحالة",
  async function (this: US02World) {
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByRole("heading", { name: "عيادة الأطفال" }));
    assert.ok(screen.getByText("د. ليلى حسن"));
    assert.ok(screen.getByText(/مؤكد/));
    assert.ok(screen.getByText(/يناير/));
  },
);

Then("لا تظهر الأعراض في قائمة الحجوزات", async function () {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.queryByText("صداع"), null);
});

Then(
  "تظهر بيانات التواصل والأعراض المحفوظة كما أُدخلت",
  async function (this: US02World) {
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByText(this.details.phone));
    assert.ok(screen.getByText("صداع"));
    assert.ok(screen.getByText(this.details.notes));
  },
);

Then("لا تُختلق أعراض غير موجودة", async function () {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.queryByText("الأعراض المحددة"), null);
});

Then(
  "تعرض الواجهة البيانات المتاحة دون إظهار أعراض غير محفوظة",
  async function (this: US02World) {
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByText(this.details.phone));
    assert.equal(screen.queryByText("صداع"), null);
  },
);

Then("تظهر رسالة مناسبة بأن الحجز غير موجود", async function () {
  const { screen } = await import("@testing-library/react");
  assert.ok(screen.getByText("الحجز غير موجود"));
});

Then("لا تُعرض بيانات حجز آخر", async function (this: US02World) {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.queryByText(this.details.patientName), null);
});

Then(
  "تتغير حالة الحجز إلى {string}",
  async function (this: US02World, status: string) {
    const booking = this.repository.findById(this.bookingId);
    assert.equal(booking?.status, status === "ملغى" ? "cancelled" : status);
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByText(new RegExp(`حالة الحجز: ${status}`)));
  },
);

Then("يصبح الموعد متاحًا في المتصفح نفسه", function (this: US02World) {
  assert.equal(this.bookingUseCases.getBookedSlotIds().has(this.slotId), false);
  const page = getDoctorPageData(
    "doctor-layla-hassan",
    this.catalog,
    this.now,
    this.bookingUseCases.getBookedSlotIds(),
  );
  assert.ok(page?.appointments.some((appointment) => appointment.id === this.slotId));
});

Then(
  "يبقى الحجز بحالة {string}",
  async function (this: US02World, status: string) {
    assert.equal(
      this.repository.findById(this.bookingId)?.status,
      status === "مؤكد" ? "confirmed" : status,
    );
    const { screen } = await import("@testing-library/react");
    assert.ok(screen.getByText(new RegExp(`حالة الحجز: ${status}`)));
  },
);

Then("لا يصبح الموعد متاحًا", function (this: US02World) {
  assert.equal(this.bookingUseCases.getBookedSlotIds().has(this.slotId), true);
});

Then("تظهر رسالة توضح انتهاء مهلة الإلغاء", async function () {
  const { screen } = await import("@testing-library/react");
  assert.ok(screen.getByText(/انتهت مهلة الإلغاء/));
});

Then("تبقى حالة الحجز {string}", function (
  this: US02World,
  status: string,
) {
  assert.equal(
    this.repository.findById(this.bookingId)?.status,
    status === "ملغى" ? "cancelled" : status,
  );
});

Then("تظهر رسالة مناسبة بأنه سبق إلغاؤه", async function (
  this: US02World,
) {
  const { screen } = await import("@testing-library/react");
  assert.ok(screen.getByText("سبق إلغاء هذا الحجز."));
  assert.deepEqual(this.cancellationResult, {
    ok: false,
    reason: "already-cancelled",
  });
});
