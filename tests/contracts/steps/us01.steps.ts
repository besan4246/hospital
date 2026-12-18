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
import type { Clinic } from "../../../src/domain/models/clinic";
import type { Doctor } from "../../../src/domain/models/doctor";
import type { Service } from "../../../src/domain/models/service";
import type { WeeklySchedule } from "../../../src/domain/models/weekly-schedule";
import type { ClinicCatalogRepository } from "../../../src/data/repositories/clinic-catalog-repository";

class ContractClinicRepository implements ClinicCatalogRepository {
  clinics: Clinic[] = [
    {
      id: "cardiology",
      name: "عيادة القلب",
      specialty: "أمراض القلب",
      description: "رعاية تجريبية للقلب.",
    },
    {
      id: "pediatrics",
      name: "عيادة الأطفال",
      specialty: "طب الأطفال",
      description: "رعاية تجريبية للأطفال.",
    },
    {
      id: "ophthalmology",
      name: "عيادة العيون",
      specialty: "طب العيون",
      description: "رعاية تجريبية للعيون.",
    },
  ];

  doctors: Doctor[] = [
    {
      id: "doctor-layla",
      name: "د. ليلى حسن",
      clinicId: "pediatrics",
    },
    {
      id: "doctor-samer",
      name: "د. سامر ناصر",
      clinicId: "cardiology",
    },
    {
      id: "doctor-maha",
      name: "د. مها أمين",
      clinicId: "ophthalmology",
    },
  ];

  services: Service[] = [
    {
      id: "consultation",
      name: "استشارة",
      durationMinutes: 30,
    },
  ];

  schedules: WeeklySchedule[] = this.createSchedules(
    [0, 1, 2, 3, 4, 5, 6],
    "09:00",
    "11:00",
  );

  listClinics() {
    return this.clinics.map((clinic) => ({ ...clinic }));
  }

  findClinicById(clinicId: string) {
    const clinic = this.clinics.find((item) => item.id === clinicId);
    return clinic ? { ...clinic } : undefined;
  }

  listDoctors() {
    return this.doctors.map((doctor) => ({ ...doctor }));
  }

  listDoctorsByClinic(clinicId: string) {
    return this.doctors
      .filter((doctor) => doctor.clinicId === clinicId)
      .map((doctor) => ({ ...doctor }));
  }

  findDoctorById(doctorId: string) {
    const doctor = this.doctors.find((item) => item.id === doctorId);
    return doctor ? { ...doctor } : undefined;
  }

  findServiceById(serviceId: string) {
    const service = this.services.find((item) => item.id === serviceId);
    return service ? { ...service } : undefined;
  }

  listSchedulesByDoctor(doctorId: string) {
    return this.schedules
      .filter((schedule) => schedule.doctorId === doctorId)
      .map((schedule) => ({ ...schedule }));
  }

  setDailySchedule(startTime: string, endTime: string) {
    this.schedules = this.createSchedules(
      [0, 1, 2, 3, 4, 5, 6],
      startTime,
      endTime,
    );
  }

  private createSchedules(
    days: WeeklySchedule["dayOfWeek"][],
    startTime: string,
    endTime: string,
  ): WeeklySchedule[] {
    return days.map((dayOfWeek) => ({
      id: `doctor-layla-${dayOfWeek}`,
      doctorId: "doctor-layla",
      serviceId: "consultation",
      dayOfWeek,
      startTime,
      endTime,
    }));
  }
}

class US01World extends World {
  repository = new ContractClinicRepository();
  now = new Date(2026, 0, 10, 8, 0);
  bookedSlotIds = new Set<string>();

  async renderApp(path: string) {
    const [{ createElement }, { render }, { App }] = await Promise.all([
      import("react"),
      import("@testing-library/react"),
      import("../../../src/app/App.tsx"),
    ]);

    window.history.pushState({}, "", path);
    render(
      createElement(App, {
        repository: this.repository,
        nowProvider: () => new Date(this.now),
        bookedSlotIds: this.bookedSlotIds,
      }),
    );
  }
}

setWorldConstructor(US01World);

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

Before(async function (this: US01World) {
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

Given("أن بيانات العيادات والأطباء التجريبية متاحة", function () {});

Given("أنه لا توجد عيادات تجريبية", function (this: US01World) {
  this.repository.clinics = [];
  this.repository.doctors = [];
  this.repository.schedules = [];
});

Given("أن طبيبًا تجريبيًا اسمه {string} موجود", function (
  this: US01World,
  name: string,
) {
  this.repository.doctors[0].name = name;
});

Given("أن ساعة الاختبار ثابتة", function (this: US01World) {
  this.now = new Date(2026, 0, 10, 8, 0);
});

Given(
  "للطبيب مواعيد تجريبية مستقبلية اليوم وفي اليوم الرابع عشر",
  function (this: US01World) {
    this.repository.setDailySchedule("07:00", "10:00");
  },
);

Given(
  "للطبيب موعدًا مضى اليوم وموعدًا في اليوم الخامس عشر",
  function (this: US01World) {
    this.repository.setDailySchedule("07:00", "10:00");
  },
);

Given("أن موعدًا آخر ضمن النافذة محجوز بالفعل", function (
  this: US01World,
) {
  this.bookedSlotIds.add("doctor-layla-2026-01-10-09:00");
});

Given(
  "أن الطبيب لا يملك مواعيد متاحة خلال نافذة الحجز",
  function (this: US01World) {
    this.repository.schedules = [];
  },
);

Given(
  "أن للطبيب أكثر من موعد متاح وصالح للحجز",
  function (this: US01World) {
    this.repository.setDailySchedule("09:00", "11:00");
  },
);

When("يستعرض المريض العيادات", async function (this: US01World) {
  await this.renderApp("/clinics");
});

When("يبحث المريض عن {string}", async function (
  this: US01World,
  query: string,
) {
  await this.renderApp("/clinics");
  const [{ screen }, { default: userEvent }] = await Promise.all([
    import("@testing-library/react"),
    import("@testing-library/user-event"),
  ]);
  await userEvent.setup().type(
    screen.getByRole("searchbox", {
      name: "ابحث عن عيادة أو تخصص أو طبيب",
    }),
    query,
  );
});

When("يبحث المريض عن طبيب غير موجود", async function (
  this: US01World,
) {
  await this.renderApp("/clinics");
  const [{ screen }, { default: userEvent }] = await Promise.all([
    import("@testing-library/react"),
    import("@testing-library/user-event"),
  ]);
  await userEvent.setup().type(
    screen.getByRole("searchbox", {
      name: "ابحث عن عيادة أو تخصص أو طبيب",
    }),
    "طبيب غير موجود",
  );
});

When(
  "يطلب المريض المواعيد المتاحة للطبيب",
  async function (this: US01World) {
    await this.renderApp("/doctors/doctor-layla");
  },
);

When("يفتح المريض صفحة الطبيب", async function (this: US01World) {
  await this.renderApp("/doctors/doctor-layla");
});

When("يختار المريض أحد المواعيد", async function (this: US01World) {
  await this.renderApp("/doctors/doctor-layla");
  const [{ screen }, { default: userEvent }] = await Promise.all([
    import("@testing-library/react"),
    import("@testing-library/user-event"),
  ]);
  await userEvent.setup().click(screen.getAllByRole("radio")[0]);
});

Then("تظهر العيادات وتخصصاتها المتاحة", async function () {
  const { screen } = await import("@testing-library/react");
  assert.ok(screen.getByRole("heading", { name: "عيادة القلب" }));
  assert.ok(screen.getByText("أمراض القلب"));
});

Then("يظهر الطبيب مرتبطًا بعيادته", async function () {
  const { screen, within } = await import("@testing-library/react");
  const pediatrics = screen.getByRole("article", { name: /عيادة الأطفال/ });
  assert.ok(
    within(pediatrics).getByRole("link", { name: /د\. ليلى حسن/ }),
  );
});

Then("تظهر نتيجة الطبيب المطابقة", async function () {
  const { screen } = await import("@testing-library/react");
  assert.ok(screen.getByRole("link", { name: /د\. ليلى حسن/ }));
});

Then("لا يتعطل البحث بسبب المسافات الزائدة", async function () {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.getAllByRole("article").length, 1);
});

Then("تظهر رسالة مناسبة لعدم توفر العيادات", async function () {
  const { screen } = await import("@testing-library/react");
  assert.ok(screen.getByText("لا توجد عيادات متاحة حاليًا"));
});

Then("لا تظهر بطاقات عيادات فارغة أو زر حجز مفعّل", async function () {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.queryAllByRole("article").length, 0);
  assert.equal(screen.queryAllByRole("button").length, 0);
});

Then("تظهر رسالة مناسبة لعدم وجود نتائج", async function () {
  const { screen } = await import("@testing-library/react");
  assert.ok(screen.getByText("لا توجد نتائج مطابقة"));
});

Then("لا تظهر بطاقات نتائج فارغة أو زر حجز مفعّل", async function () {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.queryAllByRole("article").length, 0);
  assert.equal(screen.queryAllByRole("button").length, 0);
});

Then(
  "تظهر المواعيد المستقبلية المتاحة اليوم وفي اليوم الرابع عشر",
  async function (this: US01World) {
    const { screen } = await import("@testing-library/react");
    const appointmentIds = screen
      .getAllByRole("radio")
      .map((radio) => (radio as HTMLInputElement).value);

    assert.ok(
      appointmentIds.some((id) => id.startsWith("doctor-layla-2026-01-10")),
    );
    assert.ok(
      appointmentIds.some((id) => id.startsWith("doctor-layla-2026-01-24")),
    );
  },
);

Then(
  "لا تظهر المواعيد التي مضى وقتها أو التي تقع بعد نافذة الأربعة عشر يومًا",
  async function () {
    const { screen } = await import("@testing-library/react");
    const appointmentIds = screen
      .getAllByRole("radio")
      .map((radio) => (radio as HTMLInputElement).value);

    assert.equal(
      appointmentIds.some((id) => id === "doctor-layla-2026-01-10-07:00"),
      false,
    );
    assert.equal(
      appointmentIds.some((id) => id.startsWith("doctor-layla-2026-01-25")),
      false,
    );
  },
);

Then("لا يظهر الموعد المحجوز", async function (this: US01World) {
  const { screen } = await import("@testing-library/react");
  const appointmentIds = screen
    .getAllByRole("radio")
    .map((radio) => (radio as HTMLInputElement).value);
  assert.equal(
    appointmentIds.includes("doctor-layla-2026-01-10-09:00"),
    false,
  );
});

Then("تظهر رسالة مناسبة لعدم توفر المواعيد", async function () {
  const { screen } = await import("@testing-library/react");
  assert.ok(
    screen.getByText("لا توجد مواعيد متاحة خلال الأيام الأربعة عشر القادمة."),
  );
});

Then("لا يظهر زر حجز مفعّل", async function () {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.queryAllByRole("button").length, 0);
});

Then("يصبح الموعد المختار محددًا لإتمام الحجز", async function () {
  const { screen } = await import("@testing-library/react");
  assert.equal(screen.getAllByRole("radio").filter((option) => (option as HTMLInputElement).checked).length, 1);
});

Then(
  "لا يُعامل أي موعد آخر على أنه مختار في الوقت نفسه",
  async function () {
    const { screen } = await import("@testing-library/react");
    assert.equal(
      screen
        .getAllByRole("radio")
        .filter((option) => (option as HTMLInputElement).checked).length,
      1,
    );
  },
);
